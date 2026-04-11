import { expect, Page } from '@playwright/test';

export class BoardPage {
  constructor(private readonly page: Page) {}

  async openAddBoardModal(): Promise<void> {
    await this.page.locator('button[title="Add Board"]').first().click();
  }

  async submitEmptyBoardName(): Promise<void> {
    await this.page.locator('button[type="submit"][title="Add Board"]').click();
  }

  async verifyBoardNameError(): Promise<void> {
    const nameInput = this.page.locator('input[name="name"]');
    await expect(nameInput).toHaveClass(/Input_inputError__lQpJ6/);
    await expect(nameInput).toBeFocused();
  }

  // Navigate directly to a board by its ID.
  async navigateToBoard(boardId: string): Promise<void> {
    await this.page.goto(`/boards/${boardId}`);
    await this.page.waitForURL(/\/boards\//);
  }

  // Click the "Add List" button, type the list name, then press Enter to submit.
  // The textarea uses placeholder "Enter list name..."
  async createList(listName: string): Promise<void> {
    await this.page.locator('button[title="Add List"]').click();
    await this.page.getByPlaceholder('Enter list name...').fill(listName);
    await this.page.getByPlaceholder('Enter list name...').press('Enter');
  }

  // Click the "Add Card" button on the first list, type the card name, then press Enter.
  // The textarea uses placeholder "Enter card name... [Ctrl+Enter] - open"
  async createCard(cardName: string): Promise<void> {
    await this.page.locator('button[title="Add Card"]').first().click();
    await this.page.locator('[data-rbd-droppable-id^="list:"]').first().getByPlaceholder('Enter card name... [Ctrl+Enter] - open', { exact: true }).fill(cardName);
    await this.page.locator('[data-rbd-droppable-id^="list:"]').first().getByPlaceholder('Enter card name... [Ctrl+Enter] - open', { exact: true }).press('Enter');
  }

  // Verify a card is inside a specific list's drop zone.
  // react-beautiful-dnd sets data-rbd-droppable-id="{listId}" on each list's
  // card container, giving a precise scope independent of CSS module names.
  async verifyCardInList(cardName: string, listId: string): Promise<void> {
    const dropZone = this.page.locator(`[data-rbd-droppable-id="list:${listId}"]`);
    await expect(dropZone.getByTitle(cardName)).toBeVisible();
  }

  async verifyCardNotInList(cardName: string, listId: string): Promise<void> {
    const dropZone = this.page.locator(`[data-rbd-droppable-id="list:${listId}"]`);
    await expect(dropZone.getByTitle(cardName)).not.toBeVisible();
  }

  // Verify the task count badge on the card face.
  // Tasks.jsx renders a toggle button with text "{completed}/{total}" scoped inside
  // the list's droppable zone. The button title is "Show Tasks" when collapsed (default).
  async verifyCardTaskCount(listId: string, completed: number, total: number): Promise<void> {
    const dropZone = this.page.locator(`[data-rbd-droppable-id="list:${listId}"]`);
    const countButton = dropZone.getByTitle('Show Tasks');
    await expect(countButton).toBeVisible();
    await expect(countButton).toContainText(`${completed}/${total}`);
  }

  // Verify no element with the card's title is visible anywhere on the board.
  // Used after deletion to confirm the card is completely removed from the UI.
  async verifyCardNotVisible(cardName: string): Promise<void> {
    await expect(this.page.getByTitle(cardName)).not.toBeVisible();
  }

  // Verify the card is visible on the board and return its ID.
  // Cards render their name as <div title="{name}">. Clicking navigates to
  // /cards/:id, from which the ID is extracted. The page is restored to the
  // board before returning.
  async verifyCardVisible(cardName: string): Promise<string> {
    const card = this.page.getByTitle(cardName).first();
    await expect(card).toBeVisible({ timeout: 10000 });
    await card.click();
    await this.page.waitForURL(/\/cards\//, { timeout: 15000 });
    const cardId = this.page.url().split('/cards/')[1].split(/[/?#]/)[0];
    await this.page.goBack();
    await this.page.waitForURL(/\/boards\//, { timeout: 10000 });
    return cardId;
  }
}
