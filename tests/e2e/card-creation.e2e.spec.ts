import { request as playwrightRequest } from '@playwright/test';
import { test, expect } from '../fixtures';
import { LoginPage } from '../page-objects/LoginPage';
import { BoardPage } from '../page-objects/BoardPage';
import { CardModalPage } from '../page-objects/CardModalPage';
import { ApiClient } from '../helpers/ApiClient';
import { DataFactory } from '../helpers/DataFactory';

const USER = process.env.TEST_USER ?? 'demo';
const PASS = process.env.TEST_PASSWORD ?? 'demo';

const LIST_NAME = 'E2E Test List';
const CARD_NAME = 'E2E Test Card';
const TASK_NAME = 'E2E Test Task';
const COMMENT_TEXT = 'E2E test comment';

let projectId: string;
let boardId: string;

test.beforeAll(async () => {
  const ctx = await playwrightRequest.newContext();
  const client = new ApiClient(ctx);
  await client.login(USER, PASS);
  const factory = new DataFactory(client);
  const project = await factory.seedProject('E2E Workflow Transitions');
  projectId = project.id;
  const board = await factory.seedBoard(projectId);
  boardId = board.id;
  await ctx.dispose();
});

test.afterAll(async () => {
  const ctx = await playwrightRequest.newContext();
  const client = new ApiClient(ctx);
  await client.login(USER, PASS);
  const factory = new DataFactory(client);
  await factory.cleanup(projectId);
  await ctx.dispose();
});

test('E2E: Card creation and enrichment @e2e', async ({ page, apiClient }) => {
  const loginPage = new LoginPage(page);
  const boardPage = new BoardPage(page);
  const cardModal = new CardModalPage(page);

  // Login and navigate to the pre-created board
  await loginPage.goto();
  await loginPage.login(USER, PASS);
  await loginPage.verifyLoggedIn();
  await boardPage.navigateToBoard(boardId);

  // Create list and card via UI; capture the card ID from the URL
  await boardPage.createList(LIST_NAME);
  await boardPage.createCard(CARD_NAME);
  await boardPage.verifyCardVisible(CARD_NAME);
  const foundCard = await apiClient.getCardByName(boardId, CARD_NAME);
  const cardId = foundCard!.id;

  // Open card modal and enrich with task and comment
  await cardModal.openCard(CARD_NAME);
  await cardModal.addTask(TASK_NAME);
  await cardModal.addComment(COMMENT_TEXT);
  await cardModal.verifyTaskVisible(TASK_NAME);
  await cardModal.verifyCommentVisible(COMMENT_TEXT);
  await cardModal.close();

  // Reload the board and reopen the card to verify persistence
  await boardPage.navigateToBoard(boardId);
  await cardModal.openCard(CARD_NAME);
  await cardModal.verifyTaskVisible(TASK_NAME);
  await cardModal.verifyCommentVisible(COMMENT_TEXT);
  await cardModal.close();

  // API: verify card fields via GET /api/cards/:id
  const card = await apiClient.getCard(cardId);
  expect(card.name).toBe(CARD_NAME);
  expect(card.boardId).toBe(boardId);

  // API: verify audit trail via GET /api/cards/:cardId/actions
  const actions = await apiClient.getCardActions(cardId);

  const taskAction = actions.find((a) => a.type === 'cardTaskCreate');
  expect(taskAction).toBeDefined();
  expect(taskAction?.cardId).toBe(cardId);
  expect(card.listId).toBeDefined();

  const commentAction = actions.find((a) => a.type === 'cardCommentCreate');
  expect(commentAction).toBeDefined();
  expect(commentAction?.cardId).toBe(cardId);
});
