import { test, expect, request as playwrightRequest } from '@playwright/test';
import { LoginPage } from '../page-objects/LoginPage';
import { BoardPage } from '../page-objects/BoardPage';
import { CardModalPage } from '../page-objects/CardModalPage';
import { ApiClient } from '../helpers/ApiClient';

const USER = process.env.TEST_USER ?? 'demo';
const PASS = process.env.TEST_PASSWORD ?? 'demo';

const CARD_NAME = 'E2E Transition Card';
const TASK_NAME = 'E2E Transition Task';
const LIST_OPEN = 'Open';
const LIST_IN_PROGRESS = 'In Progress';
const LIST_TO_TEST = 'To Test';

let projectId: string;
let boardId: string;
let cardId: string;
let openListId: string;
let inProgressListId: string;
let toTestListId: string;

test.beforeAll(async () => {
  const ctx = await playwrightRequest.newContext();
  const client = new ApiClient(ctx);
  await client.login(USER, PASS);

  const project = await client.createProject('E2E Workflow Transitions');
  projectId = project.id;

  const board = await client.createBoard(projectId, 'E2E Transition Board');
  boardId = board.id;

  // Create all three lists; store the IDs needed for column scoping
  const listOpen = await client.createList(boardId, LIST_OPEN);
  openListId = listOpen.id;
  const listInProgress = await client.createList(boardId, LIST_IN_PROGRESS);
  inProgressListId = listInProgress.id;
  const listToTest = await client.createList(boardId, LIST_TO_TEST);
  toTestListId = listToTest.id;

  // Seed the card in the Open list
  const card = await client.createCard(openListId, CARD_NAME);
  cardId = card.id;

  await ctx.dispose();
});

test.afterAll(async () => {
  const ctx = await playwrightRequest.newContext();
  const client = new ApiClient(ctx);
  await client.login(USER, PASS);
  await client.deleteProject(projectId);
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
  await boardPage.verifyCardInList(CARD_NAME, openListId);

  // Open the card modal and move the card to In Progress via the list dropdown
  await cardModal.openCard(CARD_NAME);
  await cardModal.moveToList(LIST_IN_PROGRESS);
  await cardModal.close();

  // Verify the card is now in In Progress and gone from Open
  await boardPage.verifyCardInList(CARD_NAME, inProgressListId);
  await boardPage.verifyCardNotInList(CARD_NAME, openListId);

  // Refresh and confirm the first transition persisted
  await boardPage.navigateToBoard(boardId);
  await boardPage.verifyCardInList(CARD_NAME, inProgressListId);

  // API: confirm listId reflects the In Progress list
  const apiClient = new ApiClient(request);
  await apiClient.login(USER, PASS);
  const cardAfterFirstMove = await apiClient.getCard(cardId);
  expect(cardAfterFirstMove.listId).toBe(inProgressListId);

  // Open the card, add a task and immediately complete it
  await cardModal.openCard(CARD_NAME);
  await page.waitForTimeout(3000)
  await cardModal.addTask(TASK_NAME);
  await cardModal.completeTask(TASK_NAME);
  await cardModal.verifyTaskCompleted(TASK_NAME);

  // Move the card to To Test while the modal is still open
  await cardModal.moveToList(LIST_TO_TEST);
  await cardModal.close();

  // Verify the card is now in To Test
  await boardPage.verifyCardInList(CARD_NAME, toTestListId);

  // Refresh and confirm the second transition persisted
  await boardPage.navigateToBoard(boardId);
  await boardPage.verifyCardInList(CARD_NAME, toTestListId);

  // Reopen the card and verify task completion state survived the reload
  await cardModal.openCard(CARD_NAME);
  await cardModal.verifyTaskVisible(TASK_NAME);
  await cardModal.verifyTaskCompleted(TASK_NAME);
  await cardModal.close();

  // API: confirm listId now reflects the To Test list
  const cardAfterSecondMove = await apiClient.getCard(cardId);
  expect(cardAfterSecondMove.listId).toBe(toTestListId);
});
