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

  // Close the card modal via the Close Card button.
  async close(): Promise<void> {
    await this.page.getByRole('button', { name: 'Close Card' }).click();
    await this.page.waitForURL(/(\/boards\/|\/projects\/)/);
  }
}
