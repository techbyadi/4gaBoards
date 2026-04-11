import { expect, Page } from '@playwright/test';

export class CardModalPage {
  constructor(private readonly page: Page) {}

  // Open a card modal by clicking the card with the given name.
  // Cards render their name in a <div title="{name}"> which triggers
  // navigation to /cards/:id on click.
  async openCard(cardName: string): Promise<void> {
    await this.page.getByTitle(cardName).first().click();
    await this.page.waitForURL(/\/cards\//);
  }

  // Click the "Add Task" button to open the task input, type the task name,
  // then press Enter to submit. The textarea uses placeholder "Enter task description..."
  async addTask(taskName: string): Promise<void> {
    await this.page.getByText('Add Task').click();
    await this.page.getByPlaceholder('Enter task description...').fill(taskName);
    await this.page.getByPlaceholder('Enter task description...').press('Enter');
  }

  // Click the "Add Comment" button to open the comment editor, type the text,
  // then click Save. The editor textarea uses a combined placeholder string.
  async addComment(commentText: string): Promise<void> {
    await this.page.getByText('Add comment').click();
    await this.page.getByPlaceholder('Enter comment...', { exact: false }).fill(commentText);
    await this.page.getByRole('button', { name: 'Save' }).click();
  }

  // Click the "Add Label" button to open the labels popup, then click the
  // label item by its name. Labels render as <span title="{labelName}">.
  async addLabel(labelName: string): Promise<void> {
    await this.page.getByRole('button', { name: 'Add Label' }).click();
    await this.page.getByTitle(labelName).click();
    // Close the popup by pressing Escape
    await this.page.keyboard.press('Escape');
  }

  // Complete a task by clicking its checkbox.
  // TaskEdit renders no wrapper div, so the task name <span title="{taskName}">
  // and the Checkbox <label> are direct siblings inside the task row div.
  // xpath=.. walks up to that row div; /label finds the <label title="Mark task as completed">.
  async completeTask(taskName: string): Promise<void> {
    await this.page.locator(`span[title="${taskName}"]`).locator('xpath=..').locator('input[type="checkbox"]').click();
  }

  // When a task is completed the Checkbox label title flips to "Mark task as uncompleted"
  // and the underlying <input type="checkbox"> becomes checked.
  async verifyTaskCompleted(taskName: string): Promise<void> {
    const checkbox = this.page.locator(`span[title="${taskName}"]`).locator('xpath=..').locator('input[type="checkbox"]');
    await expect(checkbox).toBeChecked();
  }

  // Tasks render as <span title="{taskName}"> inside the card modal.
  async verifyTaskVisible(taskName: string): Promise<void> {
    await expect(this.page.getByTitle(taskName)).toBeVisible();
  }

  // Comments render their text via MDPreview — assert by text content.
  async verifyCommentVisible(commentText: string): Promise<void> {
    await expect(this.page.getByText(commentText)).toBeVisible();
  }

  // Labels render as <span title="{labelName}"> in the modal header.
  async verifyLabelVisible(labelName: string): Promise<void> {
    await expect(this.page.getByTitle(labelName)).toBeVisible();
  }

  // Move the card to a different list using the list dropdown in the modal header.
  // The SVG icon (<title>Move Card To List</title>) has pointer-events:none so it
  // cannot be clicked directly. We go up one level via xpath=.. to reach the parent
  // <div onClick={handleDropdownClick}> that actually handles the click.
  // After the dropdown opens, options render as <div name="{listName}">.
  async moveToList(listName: string): Promise<void> {
    await this.page.locator('[class*="headerListField"]').first().click();
    await this.page.locator(`div[name="${listName}"]`).click();
  }

  // Delete the card from within the modal.
  // Clicking the trash icon (title="Delete Card") opens a DeletePopup confirmation.
  // The popup's confirm button has text content "Delete card" (lowercase). We filter
  // by exact text to avoid matching the icon-only trash button which has no text content.
  // The server calls Card.archiveOne(); after deletion the modal closes back to the board.
  async deleteCard(): Promise<void> {
    await this.page.getByTitle('Delete Card').click();
    await this.page.locator('button').filter({ hasText: /^Delete card$/ }).click();
    await this.page.waitForURL(/(\/boards\/|\/projects\/)/);
  }

  // Close the card modal via the Close Card button.
  async close(): Promise<void> {
    await this.page.getByRole('button', { name: 'Close Card' }).click();
    await this.page.waitForURL(/(\/boards\/|\/projects\/)/);
  }
}
