/// <reference lib="dom" />
import { expect, Page } from '@playwright/test';

export class BoardPage {
  constructor(private readonly page: Page) {}

  // Click the sidebar "Add Project" footer button, fill the name, and submit.
  // The popup renders input[name="name"] with placeholder "Enter project name..."
  async createProject(name: string): Promise<void> {
    await this.page.locator('button[title="Add Project"]').first().click();
    await this.page.locator('input[name="name"][placeholder="Enter project name..."]').fill(name);
    await this.page.locator('button[type="submit"][title="Add Project"]').click();
  }

  async openAddBoardModal(): Promise<void> {
    await this.page.locator('button[title="Add Board"]').first().click();
  }

  async selectProject(projectName: string): Promise<void> {
    await this.page.locator(`button[title="${projectName}"]`).click();
  }

  // Fill a board name in the open Add Board modal and submit.
  async fillBoardName(name: string): Promise<void> {
    await this.page.locator('input[name="name"]').fill(name);
    await this.page.locator('button[type="submit"][title="Add Board"]').click();
  }

  async submitEmptyBoardName(): Promise<void> {
    await this.page.locator('button[type="submit"][title="Add Board"]').click();
  }

  async verifyBoardNameError(): Promise<void> {
    const nameInput = this.page.locator('input[name="name"]');
    await expect(nameInput).toHaveClass(/Input_inputError__lQpJ6/);
    await this.page.waitForFunction(() => document.activeElement === document.querySelector('input[name="name"]'), { timeout: 5000 });
  }

  // Verify a board link with the given name is visible in the sidebar.
  async verifyBoardVisible(boardName: string): Promise<void> {
    await expect(this.page.locator(`button[title="${boardName}"]`)).toBeVisible();
  }

  // Click a board link by name, wait for navigation, and return the board ID from the URL.
  async navigateToBoardByName(boardName: string): Promise<string> {
    await this.page.locator(`button[title="${boardName}"]`).click();
    await this.page.waitForURL(/\/boards\//);
    return this.page.url().split('/boards/')[1].split(/[/?#]/)[0];
  }

  // Extract a list's ID from the DOM by matching the list name to its droppable zone.
  // Walks up from each [data-rbd-droppable-id^="list:"] element looking for an ancestor
  // that contains a [title="{listName}"] descendant (the list header button/label).
  async getListIdByName(listName: string): Promise<string> {
    const id = await this.page.evaluate((name) => {
      const droppables = Array.from(document.querySelectorAll('[data-rbd-droppable-id^="list:"]'));
      for (const droppable of droppables) {
        let ancestor: Element | null = droppable.parentElement;
        for (let depth = 0; depth < 6; depth++) {
          if (!ancestor) break;
          if (ancestor.querySelector(`[title="${name}"]`)) {
            return droppable.getAttribute('data-rbd-droppable-id')!.replace('list:', '');
          }
          ancestor = ancestor.parentElement;
        }
      }
      return null;
    }, listName);
    if (!id) throw new Error(`List "${listName}" not found on the board`);
    return id;
  }

  // Navigate directly to a board by its ID.
  async navigateToBoard(boardId: string): Promise<void> {
    await this.page.goto(`/boards/${boardId}`);
    await this.page.waitForURL(/\/boards\//);
  }

  // Click the "Add List" button, type the list name, press Enter to submit, then Escape
  // to close the input. After Enter the app stays in add-list mode (input remains open),
  // so without Escape a subsequent createList call can't find the "Add List" button.
  async createList(listName: string): Promise<void> {
    await this.page.locator('button[title="Add List"]').click();
    await this.page.getByPlaceholder('Enter list name...').fill(listName);
    await this.page.getByPlaceholder('Enter list name...').press('Enter');
    await this.page.keyboard.press('Escape');
  }

  // Wait for at least one list drop zone to be visible, confirming the board has loaded.
  async waitForBoard(): Promise<void> {
    await this.page.locator('[data-rbd-droppable-id^="list:"]').first().waitFor({ state: 'visible' });
  }

  // Click the "Add Card" button on the first list to open the card name textarea.
  async openAddCardInput(): Promise<void> {
    await this.page.locator('button[title="Add Card"]').first().click();
  }

  // Press Enter in the card name textarea without filling a name (empty submission).
  async submitEmptyCardName(): Promise<void> {
    await this.page.locator('[data-rbd-droppable-id^="list:"]').first().getByPlaceholder('Enter card name... [Ctrl+Enter] - open', { exact: true }).press('Enter');
  }

  // Verify the card name textarea shows an error state after an empty submission.
  // The React component adds an inputError CSS module class and retains focus.
  async verifyCardNameError(): Promise<void> {
    const textarea = this.page.locator('[data-rbd-droppable-id^="list:"]').first().getByPlaceholder('Enter card name... [Ctrl+Enter] - open', { exact: true });
    await expect(textarea).toHaveClass(/textareaError/);
    await expect(textarea).toBeFocused();
  }

  // Fill the card name textarea (already open) and press Enter to create the card.
  async fillCardName(cardName: string): Promise<void> {
    const textarea = this.page.locator('[data-rbd-droppable-id^="list:"]').first().getByPlaceholder('Enter card name... [Ctrl+Enter] - open', { exact: true });
    await textarea.fill(cardName);
    await textarea.press('Enter');
  }

  // Click the "Add Card" button on the first list, type the card name, then press Enter.
  // The textarea uses placeholder "Enter card name... [Ctrl+Enter] - open"
  async createCard(cardName: string): Promise<void> {
    await this.openAddCardInput();
    await this.fillCardName(cardName);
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
