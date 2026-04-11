import { test, expect, request as playwrightRequest } from '@playwright/test';
import { ApiClient } from '../helpers/ApiClient';
import { DataFactory } from '../helpers/DataFactory';

const USER = process.env.TEST_USER ?? 'demo';
const PASS = process.env.TEST_PASSWORD ?? 'demo';

test('API: Full creation chain preserves parent relationships @api', async () => {
  const context = await playwrightRequest.newContext();
  const client = new ApiClient(context);
  await client.login(USER, PASS);
  const factory = new DataFactory(client);

  const project = await factory.seedProject('Test Project');
  const board = await factory.seedBoard(project.id);
  const list = await factory.seedList(board.id);

  expect(project.id).toBeDefined();
  expect(project.name).toContain('Test Project');
  expect(board.id).toBeDefined();
  expect(board.projectId).toBe(project.id);
  expect(list.id).toBeDefined();
  expect(list.boardId).toBe(board.id);

  // Create card to complete the chain
  const card = await factory.seedCard(list.id, 'Test Card');
  expect(card.id).toBeDefined();
  expect(card.listId).toBe(list.id);

  await factory.cleanup(project.id);
  await context.dispose();
});

test('API: Card update persists correctly @api', async () => {
  const context = await playwrightRequest.newContext();
  const client = new ApiClient(context);
  await client.login(USER, PASS);
  const factory = new DataFactory(client);

  const project = await factory.seedProject();
  const board = await factory.seedBoard(project.id);
  const list = await factory.seedList(board.id);
  const card = await factory.seedCard(list.id, 'Test Card');

  // Update card name
  const updatedName = `Updated Card ${Date.now()}`;
  await client.updateCard(card.id, { name: updatedName });

  // Fetch and verify the change persisted
  const fetched = await client.getCard(card.id);
  expect(fetched.id).toBe(card.id);
  expect(fetched.name).toBe(updatedName);

  await factory.cleanup(project.id);
  await context.dispose();
});

test('API: Task and comment attach to correct card @api', async () => {
  const context = await playwrightRequest.newContext();
  const client = new ApiClient(context);
  await client.login(USER, PASS);
  const factory = new DataFactory(client);

  const project = await factory.seedProject();
  const board = await factory.seedBoard(project.id);
  const list = await factory.seedList(board.id);
  const card = await factory.seedCard(list.id, 'Test Card');

  // Add a task and a comment to the card
  const task = await client.createTask(card.id, `Test Task ${Date.now()}`);
  const comment = await client.createComment(card.id, `Test Comment ${Date.now()}`);

  // Fetch the card's action log
  const actions = await client.getCardActions(card.id);

  // Locate the task-create and comment-create actions
  const taskAction = actions.find((a) => a.type === 'cardTaskCreate' && a.taskId === task.id);
  const commentAction = actions.find((a) => a.type === 'cardCommentCreate' && a.commentId === comment.id);

  // Both actions must exist and reference the correct card
  expect(taskAction).toBeDefined();
  expect(taskAction?.cardId).toBe(card.id);

  expect(commentAction).toBeDefined();
  expect(commentAction?.cardId).toBe(card.id);

  await factory.cleanup(project.id);
  await context.dispose();
});

test('API: Deleted card returns correct failure response @api', async () => {
  const context = await playwrightRequest.newContext();
  const client = new ApiClient(context);
  await client.login(USER, PASS);
  const factory = new DataFactory(client);

  const project = await factory.seedProject();
  const board = await factory.seedBoard(project.id);
  const list = await factory.seedList(board.id);
  const card = await factory.seedCard(list.id, 'Test Card');

  // Delete the card
  await client.deleteCard(card.id);

  // Fetch the deleted card — server archives it, so GET must return 404
  const status = await client.getCardStatus(card.id);
  expect(status).toBe(404);

  await factory.cleanup(project.id);
  await context.dispose();
});

test('API: Board export returns valid download URL @api', async () => {
  const context = await playwrightRequest.newContext();
  const client = new ApiClient(context);
  await client.login(USER, PASS);
  const factory = new DataFactory(client);

  const project = await factory.seedProject();
  const board = await factory.seedBoard(project.id);
  const list = await factory.seedList(board.id);
  await factory.seedCard(list.id, 'Test Card');

  // Export the board — returns a URL string pointing to the generated .tgz
  const exportUrl = await client.exportBoard(board.id);

  // Verify the response is a non-empty URL string containing the board id
  expect(typeof exportUrl).toBe('string');
  expect(exportUrl.length).toBeGreaterThan(0);
  expect(exportUrl).toContain(board.id);

  // Download the file — /exports/* uses cookie auth, not Bearer
  const downloadStatus = await client.downloadExport(exportUrl);
  expect(downloadStatus).toBe(200);

  await factory.cleanup(project.id);
  await context.dispose();
});
