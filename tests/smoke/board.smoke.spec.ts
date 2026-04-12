import { test } from '@playwright/test';
import { request as playwrightRequest } from '@playwright/test';
import { LoginPage } from '../page-objects/LoginPage';
import { BoardPage } from '../page-objects/BoardPage';
import { ApiClient } from '../helpers/ApiClient';
import { DataFactory } from '../helpers/DataFactory';

const USER = process.env.TEST_USER ?? 'demo';
const PASS = process.env.TEST_PASSWORD ?? 'demo';

const BOARD_NAME = 'Smoke Board';

let projectName: string;

test.afterAll(async () => {
  const ctx = await playwrightRequest.newContext();
  const client = new ApiClient(ctx);
  await client.login(USER, PASS);
  const projects = await client.getProjects();
  const project = projects.find((p) => p.name === projectName);
  if (project) {
    const factory = new DataFactory(client);
    await factory.cleanup(project.id);
  }
  await ctx.dispose();
});

test('UI Validation: Board creation flow and error state @smoke', async ({ page }) => {
  projectName = `Smoke Project ${Date.now()}`;

  const loginPage = new LoginPage(page);
  const boardPage = new BoardPage(page);

  // Step 1: Login via UI
  await loginPage.goto();
  await loginPage.login(USER, PASS);
  await loginPage.verifyLoggedIn();

  // Step 2: Create project via UI
  await boardPage.createProject(projectName);

  // Step 3: Open the Add Board modal
  await boardPage.openAddBoardModal();

  // Step 4: Submit with empty name — verify error state
  await boardPage.submitEmptyBoardName();
  await boardPage.verifyBoardNameError();

  // Step 5: Fill a valid board name and submit
  await boardPage.fillBoardName(BOARD_NAME);

  // Step 6: Verify the board appears in the sidebar
  await boardPage.verifyBoardVisible(BOARD_NAME);
});
