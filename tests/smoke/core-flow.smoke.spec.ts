import { test, expect } from '@playwright/test';
import { LoginPage } from '../page-objects/LoginPage';
import { BoardPage } from '../page-objects/BoardPage';
import { CardModalPage } from '../page-objects/CardModalPage';

const USER = process.env.TEST_USER ?? 'demo';
const PASS = process.env.TEST_PASSWORD ?? 'demo';

const DEMO_BOARD = 'Learn 4ga Boards';
const CARD_NAME = 'Smoke Test Card';

test('Smoke: Core card creation on demo board @smoke', async ({ page }) => {
  const loginPage = new LoginPage(page);
  const boardPage = new BoardPage(page);
  const cardModal = new CardModalPage(page);

  // Login via UI
  await loginPage.goto();
  await loginPage.login(USER, PASS);
  await loginPage.verifyLoggedIn();

  // Click the demo board in the sidebar and wait for lists to load
  await boardPage.navigateToBoardByName(DEMO_BOARD);
  await boardPage.waitForBoard();

  // Open the Add Card input on the first list, submit empty, verify error state
  await boardPage.openAddCardInput();
  await boardPage.submitEmptyCardName();
  await boardPage.verifyCardNameError();

  // Fill a valid card name and create the card
  await boardPage.fillCardName(CARD_NAME);

  // Verify the card appears on the board
  await expect(page.getByTitle(CARD_NAME)).toBeVisible();

  // Refresh and verify the card persists
  await page.reload();
  await boardPage.waitForBoard();
  await expect(page.getByTitle(CARD_NAME)).toBeVisible();

  // Open the card and delete it via the modal
  await cardModal.openCard(CARD_NAME);
  await cardModal.deleteCard();

  // Verify the card is no longer displayed
  await boardPage.verifyCardNotVisible(CARD_NAME);
});
