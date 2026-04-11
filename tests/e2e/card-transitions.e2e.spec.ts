import { test, expect, request as playwrightRequest } from '@playwright/test';
import { LoginPage } from '../page-objects/LoginPage';
import { BoardPage } from '../page-objects/BoardPage';
import { CardModalPage } from '../page-objects/CardModalPage';
import { ApiClient } from '../helpers/ApiClient';
import { DataFactory } from '../helpers/DataFactory';

const USER = process.env.TEST_USER ?? 'demo';
const PASS = process.env.TEST_PASSWORD ?? 'demo';

const TASK_NAME = 'E2E Transition Task';

let projectId: string;
let boardId: string;
let cardId: string;
let cardName: string;
let openListId: string;
let inProgressListId: string;
let toTestListId: string;
let inProgressListName: string;
let toTestListName: string;

test.beforeAll(async () => {
  const ctx = await playwrightRequest.newContext();
  const client = new ApiClient(ctx);
  await client.login(USER, PASS);
  const factory = new DataFactory(client);

  const project = await factory.seedProject('E2E Workflow Transitions');
  projectId = project.id;
  const board = await factory.seedBoard(projectId);
  boardId = board.id;

  const listOpen = await factory.seedList(boardId, 'Open');
  openListId = listOpen.id;
  const listInProgress = await factory.seedList(boardId, 'In Progress');
  inProgressListId = listInProgress.id;
  inProgressListName = listInProgress.name;
  const listToTest = await factory.seedList(boardId, 'To Test');
  toTestListId = listToTest.id;
  toTestListName = listToTest.name;

  const card = await factory.seedCard(openListId, 'E2E Transition Card');
  cardId = card.id;
  cardName = card.name;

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

test('E2E: Workflow state transition integrity @e2e', async ({ page, request }) => {
  const loginPage = new LoginPage(page);
  const boardPage = new BoardPage(page);
  const cardModal = new CardModalPage(page);

  // Login and navigate to the pre-created board
  await loginPage.goto();
  await loginPage.login(USER, PASS);
  await loginPage.verifyLoggedIn();
  await boardPage.navigateToBoard(boardId);

  // Verify the card starts in the Open list
  await boardPage.verifyCardInList(cardName, openListId);

  // Open the card modal and move the card to In Progress via the list dropdown
  await cardModal.openCard(cardName);
  await cardModal.moveToList(inProgressListName);
  await cardModal.close();

  // Verify the card is now in In Progress and gone from Open
  await boardPage.verifyCardInList(cardName, inProgressListId);
  await boardPage.verifyCardNotInList(cardName, openListId);

  // Refresh and confirm the first transition persisted
  await boardPage.navigateToBoard(boardId);
  await boardPage.verifyCardInList(cardName, inProgressListId);

  // API: confirm listId reflects the In Progress list
  const apiClient = new ApiClient(request);
  await apiClient.login(USER, PASS);
  const cardAfterFirstMove = await apiClient.getCard(cardId);
  expect(cardAfterFirstMove.listId).toBe(inProgressListId);

  // Open the card, add a task and immediately complete it
  await cardModal.openCard(cardName);
  await page.waitForTimeout(3000);
  await cardModal.addTask(TASK_NAME);
  await cardModal.completeTask(TASK_NAME);
  await cardModal.verifyTaskCompleted(TASK_NAME);

  // Move the card to To Test while the modal is still open
  await cardModal.moveToList(toTestListName);
  await cardModal.close();

  // Verify the card is now in To Test
  await boardPage.verifyCardInList(cardName, toTestListId);

  // Refresh and confirm the second transition persisted
  await boardPage.navigateToBoard(boardId);
  await boardPage.verifyCardInList(cardName, toTestListId);

  // Reopen the card and verify task completion state survived the reload
  await cardModal.openCard(cardName);
  await cardModal.verifyTaskVisible(TASK_NAME);
  await cardModal.verifyTaskCompleted(TASK_NAME);
  await cardModal.close();

  // API: confirm listId now reflects the To Test list
  const cardAfterSecondMove = await apiClient.getCard(cardId);
  expect(cardAfterSecondMove.listId).toBe(toTestListId);
});
