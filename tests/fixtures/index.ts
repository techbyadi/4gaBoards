import { test as base } from '@playwright/test';
import { ApiClient } from '../helpers/ApiClient';

const USER = process.env.TEST_USER ?? 'demo';
const PASS = process.env.TEST_PASSWORD ?? 'demo';

type Fixtures = {
  apiClient: ApiClient;
};

export const test = base.extend<Fixtures>({
  apiClient: async ({ request }, use) => {
    const client = new ApiClient(request);
    await client.login(USER, PASS);
    await use(client);
  },
});

export { expect } from '@playwright/test';
