import { expect, Page } from '@playwright/test';

export class LoginPage {
  constructor(private readonly page: Page) {}

  async goto(): Promise<void> {
    await this.page.goto('/login');
  }

  async login(username: string, password: string): Promise<void> {
    // The form uses div labels (not <label for="…">), so we locate by the
    // input's name attribute — the most stable semantic handle available.
    await this.page.locator('input[name="emailOrUsername"]').fill(username);
    await this.page.locator('input[name="password"]').fill(password);
    await this.page.getByRole('button', { name: 'Log in' }).click();
  }

  async verifyLoggedIn(): Promise<void> {
    // URL must leave /login and the app header logo must be visible.
    await this.page.waitForLoadState('networkidle');
    await expect(this.page).not.toHaveURL(/\/login/);
    await expect(this.page.getByRole('img', { name: '4ga Boards' })).toBeVisible({ timeout: 10000 });
  }
}
