import { test, expect, request as playwrightRequest } from '@playwright/test';
import { LoginPage } from '../page-objects/LoginPage';
import { BoardPage } from '../page-objects/BoardPage';
import { CardModalPage } from '../page-objects/CardModalPage';
import { ApiClient } from '../helpers/ApiClient';

const USER = process.env.TEST_USER ?? 'demo';
const PASS = process.env.TEST_PASSWORD ?? 'demo';

const CARD_NAME = 'E2E Deletion Card';
const TASK_NAME = 'E2E Deletion Task';
const COMMENT_TEXT = 'E2E deletion comment';
const LIST_ONE = 'To Do';
const LIST_TWO = 'In Review';

let projectId: string;
let boardId: string;
let cardId: string;
let listOneId: string;
let listTwoId: string;

test.beforeAll(async () => {
  const ctx = await playwrightRequest.newContext();
  const client = new ApiClient(ctx);
  await client.login(USER, PASS);

  const project = await client.createProject('E2E Deletion Semantics');
  projectId = project.id;

  const board = await client.createBoard(projectId, 'E2E Deletion Board');
  boardId = board.id;

  const listOne = await client.createList(boardId, LIST_ONE);
  listOneId = listOne.id;
  const listTwo = await client.createList(boardId, LIST_TWO);
  listTwoId = listTwo.id;

  const card = await client.createCard(listOneId, CARD_NAME);
  cardId = card.id;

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
  await client.deleteProject(projectId);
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
  await boardPage.verifyCardInList(CARD_NAME, listOneId);
  await boardPage.verifyCardTaskCount(listOneId, 0, 1);

  // Open the card and verify the task and comment are present
  await cardModal.openCard(CARD_NAME);
  await cardModal.verifyTaskVisible(TASK_NAME);
  await cardModal.verifyCommentVisible(COMMENT_TEXT);

  // Move the card to the second list via the modal list dropdown
  await cardModal.moveToList(LIST_TWO);
  await cardModal.close();

  // Verify the card is in the second list and gone from the first
  await boardPage.verifyCardInList(CARD_NAME, listTwoId);
  await boardPage.verifyCardNotInList(CARD_NAME, listOneId);

  // Reopen the card — task and comment must survive the list move
  await cardModal.openCard(CARD_NAME);
  await cardModal.verifyTaskVisible(TASK_NAME);
  await cardModal.verifyCommentVisible(COMMENT_TEXT);

  // Delete the card from within the modal using the trash icon + confirmation popup
  await cardModal.deleteCard();

  // Board is shown — verify the card is no longer visible anywhere
  await boardPage.verifyCardNotVisible(CARD_NAME);

  // API: GET /api/cards/:id must return 404 — Card.archiveOne() removes it from queries
  await expect(async () => {
    const status = await apiClient.getCardStatus(cardId);
    expect(status).toBe(404);
  }).toPass({ timeout: 10000 });
});
