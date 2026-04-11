import { test, expect, request as playwrightRequest } from '@playwright/test';
import { LoginPage } from '../page-objects/LoginPage';
import { BoardPage } from '../page-objects/BoardPage';
import { CardModalPage } from '../page-objects/CardModalPage';
import { ApiClient } from '../helpers/ApiClient';
import { DataFactory } from '../helpers/DataFactory';

const USER = process.env.TEST_USER ?? 'demo';
const PASS = process.env.TEST_PASSWORD ?? 'demo';

const TASK_NAME = 'E2E Deletion Task';
const COMMENT_TEXT = 'E2E deletion comment';

let projectId: string;
let boardId: string;
let cardId: string;
let cardName: string;
let listOneId: string;
let listTwoId: string;
let listTwoName: string;

test.beforeAll(async () => {
  const ctx = await playwrightRequest.newContext();
  const client = new ApiClient(ctx);
  await client.login(USER, PASS);
  const factory = new DataFactory(client);

  const project = await factory.seedProject('E2E Deletion Semantics');
  projectId = project.id;
  const board = await factory.seedBoard(projectId);
  boardId = board.id;

  const listOne = await factory.seedList(boardId, 'To Do');
  listOneId = listOne.id;
  const listTwo = await factory.seedList(boardId, 'In Review');
  listTwoId = listTwo.id;
  listTwoName = listTwo.name;

  const card = await factory.seedCard(listOneId, 'E2E Deletion Card');
  cardId = card.id;
  cardName = card.name;

  await client.createTask(cardId, TASK_NAME);
  await client.createComment(cardId, COMMENT_TEXT);

  await ctx.dispose();
});

test.afterAll(async () => {
  // If the card was deleted by the test, deleteProject still cleans up the rest.
  // If the test failed before deletion, the project cleanup removes everything.
  const ctx = await playwrightRequest.newContext();
  const client = new ApiClient(ctx);
  await client.login(USER, PASS);
  const factory = new DataFactory(client);
  await factory.cleanup(projectId);
  await ctx.dispose();
});

test('E2E: Deletion semantics after mutation @e2e', async ({ page, request }) => {
  const loginPage = new LoginPage(page);
  const boardPage = new BoardPage(page);
  const cardModal = new CardModalPage(page);

  const apiClient = new ApiClient(request);
  await apiClient.login(USER, PASS);

  // Login and navigate to the pre-created board
  await loginPage.goto();
  await loginPage.login(USER, PASS);
  await loginPage.verifyLoggedIn();
  await boardPage.navigateToBoard(boardId);

  // Verify card is in the first list and shows the task count badge (0/1)
  await boardPage.verifyCardInList(cardName, listOneId);
  await boardPage.verifyCardTaskCount(listOneId, 0, 1);

  // Open the card and verify the task and comment are present
  await cardModal.openCard(cardName);
  await cardModal.verifyTaskVisible(TASK_NAME);
  await cardModal.verifyCommentVisible(COMMENT_TEXT);

  // Move the card to the second list via the modal list dropdown
  await cardModal.moveToList(listTwoName);
  await cardModal.close();

  // Verify the card is in the second list and gone from the first
  await boardPage.verifyCardInList(cardName, listTwoId);
  await boardPage.verifyCardNotInList(cardName, listOneId);

  // Reopen the card — task and comment must survive the list move
  await cardModal.openCard(cardName);
  await cardModal.verifyTaskVisible(TASK_NAME);
  await cardModal.verifyCommentVisible(COMMENT_TEXT);

  // Delete the card from within the modal using the trash icon + confirmation popup
  await cardModal.deleteCard();

  // Board is shown — verify the card is no longer visible anywhere
  await boardPage.verifyCardNotVisible(cardName);

  // API: GET /api/cards/:id must return 404 — Card.archiveOne() removes it from queries
  await expect(async () => {
    const status = await apiClient.getCardStatus(cardId);
    expect(status).toBe(404);
  }).toPass({ timeout: 10000 });
});
