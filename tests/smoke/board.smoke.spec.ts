import { test } from '@playwright/test';
import { LoginPage } from '../page-objects/LoginPage';
import { BoardPage } from '../page-objects/BoardPage';

const USER = process.env.TEST_USER ?? 'demo';
const PASS = process.env.TEST_PASSWORD ?? 'demo';

test('UI Validation: Empty board name error state @smoke', async ({ page }) => {
  const loginPage = new LoginPage(page);
  const boardPage = new BoardPage(page);

  await loginPage.goto();
  await loginPage.login(USER, PASS);
  await loginPage.verifyLoggedIn();

  await boardPage.openAddBoardModal();
  await boardPage.submitEmptyBoardName();
  await boardPage.verifyBoardNameError();
});
