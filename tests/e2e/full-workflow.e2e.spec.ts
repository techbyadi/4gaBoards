import { request as playwrightRequest } from '@playwright/test';
import { test, expect } from '../fixtures';
import { LoginPage } from '../page-objects/LoginPage';
import { BoardPage } from '../page-objects/BoardPage';
import { CardModalPage } from '../page-objects/CardModalPage';
import { ApiClient } from '../helpers/ApiClient';

const USER = process.env.TEST_USER ?? 'demo';
const PASS = process.env.TEST_PASSWORD ?? 'demo';

const BOARD_NAME = 'Full Workflow Board';
const LIST_ONE = 'Backlog';
const LIST_TWO = 'In Progress';
const CARD_NAME = 'Full Workflow Card';
const TASK_NAME = 'Full Workflow Task';

// projectName is set inside the test with a timestamp and read in afterAll for cleanup.
let projectName: string;

test.afterAll(async () => {
  const ctx = await playwrightRequest.newContext();
  const client = new ApiClient(ctx);
  await client.login(USER, PASS);
  const projects = await client.getProjects();
  const project = projects.find((p) => p.name === projectName);
  if (project) await client.deleteProject(project.id);
  await ctx.dispose();
});

test('E2E: Full workflow via UI @e2e', async ({ page, apiClient }) => {
  projectName = `E2E Full Workflow ${Date.now()}`;

  const loginPage = new LoginPage(page);
  const boardPage = new BoardPage(page);
  const cardModal = new CardModalPage(page);

  // Step 1: Login via UI
  await loginPage.goto();
  await loginPage.login(USER, PASS);
  await loginPage.verifyLoggedIn();

  // Step 2: Create project via UI
  await boardPage.createProject(projectName);

  // Step 3: Create board via UI and navigate into it to capture the board ID
  await boardPage.selectProject(projectName);
  await boardPage.openAddBoardModal();
  await boardPage.submitEmptyBoardName();
  await boardPage.verifyBoardNameError();
  await boardPage.fillBoardName(BOARD_NAME);
  await boardPage.verifyBoardVisible(BOARD_NAME);

  const boardId = await boardPage.navigateToBoardByName(BOARD_NAME);

  // Step 4: Create two lists via UI, then fetch their IDs from the API
  await boardPage.createList(LIST_ONE);
  await expect(page.getByTitle(LIST_ONE)).toBeVisible({ timeout: 10000 });
  await boardPage.createList(LIST_TWO);
  await expect(page.getByTitle(LIST_TWO)).toBeVisible({ timeout: 10000 });

  const lists = await apiClient.getLists(boardId);
  const listOne = lists.find((l) => l.name === LIST_ONE);
  const listTwo = lists.find((l) => l.name === LIST_TWO);
  if (!listOne) throw new Error(`List "${LIST_ONE}" not found via API`);
  if (!listTwo) throw new Error(`List "${LIST_TWO}" not found via API`);
  const listOneId = listOne.id;
  const listTwoId = listTwo.id;

  // Step 5: Create a card in list 1 and capture its ID from the URL
  await boardPage.createCard(CARD_NAME);
  const foundCard = await apiClient.getCardByName(boardId, CARD_NAME);
  const cardId = foundCard!.id;

  // Step 6: Open the card, add a task, and close the modal
  await cardModal.openCard(CARD_NAME);
  await cardModal.addTask(TASK_NAME);
  await cardModal.verifyTaskVisible(TASK_NAME);
  await cardModal.close();

  // Verify the task count badge on the card face shows 0/1 (created, not yet completed)
  await boardPage.verifyCardTaskCount(listOneId, 0, 1);

  // Step 7: Move the card to list 2 via the card modal list dropdown
  await cardModal.openCard(CARD_NAME);
  await cardModal.moveToList(LIST_TWO);
  await cardModal.close();

  // Step 8: Verify the card is in list 2 and gone from list 1
  await boardPage.verifyCardInList(CARD_NAME, listTwoId);
  await boardPage.verifyCardNotInList(CARD_NAME, listOneId);

  // Step 9: Reload the board and verify the move persisted
  await boardPage.navigateToBoard(boardId);
  await boardPage.verifyCardInList(CARD_NAME, listTwoId);

  // Reopen the card and verify the task survived the list move and reload
  await cardModal.openCard(CARD_NAME);
  await cardModal.verifyTaskVisible(TASK_NAME);
  await cardModal.close();

  // Step 10: API — verify the card's name, list, and board
  const card = await apiClient.getCard(cardId);
  expect(card.name).toBe(CARD_NAME);
  expect(card.listId).toBe(listTwoId);
  expect(card.boardId).toBe(boardId);

  // API — verify the task creation is recorded in the audit trail
  const actions = await apiClient.getCardActions(cardId);
  const taskAction = actions.find((a) => a.type === 'cardTaskCreate');
  expect(taskAction).toBeDefined();
  expect(taskAction?.cardId).toBe(cardId);
});
