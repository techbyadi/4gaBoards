# AI Interaction Log

This file documents key AI-assisted interactions during the development of this test suite. All architectural decisions, feature selections, and testing strategies were made independently. AI tooling (Claude Code) was used to accelerate implementation of decisions already made.

---

## Session 1: Codebase Exploration

**Objective:** Understand the application stack, API surface, and auth mechanism before writing any code.

**Prompt:**
```
I am building a Playwright TypeScript E2E test suite for 4ga Boards,
an open source Kanban app. The suite follows a three-tier architecture:

- Tier 1: Smoke tests (login, board render, UI validation)
- Tier 2: API contract tests (backend invariants, no browser)
- Tier 3: E2E workflow tests (full card lifecycle, UI + API)

The test files will live in a tests/ folder with this structure:
tests/api/
tests/smoke/
tests/e2e/
tests/fixtures/
tests/helpers/
tests/page-objects/

Do not write any code yet. First I need to explore the codebase.
```

**Key findings from exploration:**
- Stack: React 18 + Redux, Sails.js, PostgreSQL, Socket.IO
- Auth: JWT via Bearer token on `/api/*` routes; cookie-based on `/exports/*`
- Ports: UI and API both on `http://localhost:3000` in Docker setup
- Domain model: Project → Board → List → Card → Tasks / Comments / Attachments
- Soft deletes: archived cards return 404 on subsequent GET
- Frontend routes confirmed: `/login`, `/boards/:id`, `/cards/:id`

**Decision made:** Proceed with Bearer token auth for ApiClient. Use `storageState` for UI test session reuse.

---

## Session 2: ApiClient Generation

**Objective:** Generate a typed API wrapper based on confirmed codebase findings.

**Prompt:**
```
I am building a Playwright TypeScript E2E test suite for 4ga Boards.
Read AGENTS.md and TEST_PLAN.md first, then create tests/helpers/ApiClient.ts
with typed methods for: login, createProject, createBoard, createList,
createCard, createTask, createComment, getCard, getCardActions,
deleteCard, exportBoard. Use cookie-based auth via Playwright's
APIRequestContext. Base URL from process.env.API_URL or http://localhost:3000.
No hardcoded credentials.
```

**Issue encountered:** Generated client used cookie auth but codebase exploration confirmed `/api/*` uses Bearer token, not cookies. Corrected auth mechanism manually.

**Resolution:** Updated `authHeaders` getter to return `Authorization: Bearer ${this.token}` instead of `Cookie` header. Verified with curl before updating code.

**Learning:** Always verify auth mechanism against running app before generating API client code. The codebase exploration step was essential — without it the generated code would have silently failed on every authenticated request.

---

## Session 3: API Contract Tests

**Prompt:**
```
Look at tests/api/smoke.api.spec.ts and tests/helpers/ApiClient.ts.
From TEST_PLAN.md check Tier 2 — Contract Layer (API tests)
API: Full creation chain preserves parent relationships and create
cards.api.spec.ts with the first api test: Create project → board → list → card
via API. Verify each response has an id and correct parent reference.
```

**Issue encountered:** `POST /api/lists/:listId/cards` returned HTTP 422. Investigated `server/api/controllers/cards/create.js` — `position` field is required but was not included in the request body.

**Resolution:** Added `position: 1` to `createCard` in ApiClient. Applied same fix to `createTask` and `createList` after identifying the pattern — all ordered entities in this app require a `position` field.

**Pattern identified:** Every entity that supports ordering (lists, cards, tasks) requires `position` in the creation payload. This is a backend convention, not documented in the README.

---

## Session 4: Page Objects and CardModalPage

**Prompt:**
```
Look at tests/page-objects/LoginPage.ts and BoardPage.ts for the pattern.
Create tests/page-objects/CardModalPage.ts with methods needed for this flow:
- open card modal
- add task
- add comment
- add label
- verify task visible
- verify comment visible
- verify label visible
- close modal

Check the running app at http://localhost:3000 for correct locators.
TypeScript. Use getByRole, getByPlaceholder, getByTitle locators.
```

**Issue encountered:** `getByRole('button', { name: 'Add Task' })` resolved to 2 elements — one icon button in the modal header and one text button in the task section body. Strict mode violation.

**Resolution:** Used `getByText('Add Task')` to target the visible text button specifically, avoiding the icon-only header button.

**Issue encountered:** `moveToList` timed out on `getByTitle('Move Card To List')` — the title is on an SVG child element with `pointer-events: none`, making it unclickable.

**Resolution:** Replaced with `locator('[class*="headerListField"]').first().click()` to target the parent container directly.

---

## Session 5: E2E Workflow Tests

**Prompt:**
```
Refer tests/e2e/card-creation.e2e.spec.ts and tests/api/cards.api.spec.ts
and add API verification at the end of the existing E2E test:
1. Use ApiClient to call GET /api/cards/:id
   - Verify card name matches CARD_NAME
   - Verify listId is defined
   - Verify boardId matches the test boardId
2. Use ApiClient to call GET /api/cards/:cardId/actions
   - Verify at least one action with type containing "cardCreate" exists
```

**Prompt:**
```
Look at tests/e2e/card-creation.e2e.spec.ts for the pattern.
Create tests/e2e/card-transitions.e2e.spec.ts for this scenario:

Setup via API in beforeAll:
- Create project, board, three lists named "Open", "In Progress", "To Test"
- Create one card in the "Open" list

UI flow:
- Login and navigate to the board
- Verify card is visible in Open list
- Move card from Open → In Progress via UI
- Verify card appears in In Progress column
- Refresh page — verify card still in In Progress
- Verify listId via GET /api/cards/:id matches In Progress list id
- Open card — add a task and complete it via UI
- Move card again from In Progress → To Test via UI
- Refresh board — verify card still in To Test
- Reopen card — verify task completion state is preserved
- Verify listId updated again via GET /api/cards/:id

Use LoginPage, BoardPage, CardModalPage for UI.
Use ApiClient for setup, cleanup, and API verification.
Cleanup project in afterAll.
Tag @e2e. TypeScript.
```

**Prompt:**
```
Check e2e folder files and create another file for this test case
from TEST_PLAN.md file: E2E: Deletion semantics after mutation.
For delete card here's the web element:
<button title="Delete Card" type="button" class="Button_button__MyUo6 Button_icon__bTwLt">
```

---

## Session 6: DataFactory Refactor

**Prompt:**
```
Create tests/helpers/DataFactory.ts with a class that takes an ApiClient
in the constructor and has two methods:
createFullStack(name?) — creates a project, board, and list using the ApiClient.
Uses name + Date.now() for unique naming. Returns { project, board, list }.
cleanup(projectId: string) — calls client.deleteProject.

Then update tests/api/cards.api.spec.ts,
tests/e2e/card-transitions.e2e.spec.ts, and
tests/e2e/card-deletion.e2e.spec.ts to use DataFactory
instead of repeated project/board/list creation code.
```

**Architectural decision:** Redesigned DataFactory from a single `createFullStack` composite method to individual composable methods. Reason: different tests need different combinations of resources — a composite method creates unnecessary data and obscures test intent.

**Final prompt:**
```
Replace tests/helpers/DataFactory.ts with this design:
Individual methods — createProject, createBoard, createList,
createCard, cleanup. Each method takes a name parameter with
a default of 'Test' and appends Date.now() for uniqueness.
No createFullStack method.

Then update cards.api.spec.ts file and all three E2E test
beforeAll blocks to use DataFactory methods individually
instead of calling ApiClient directly for data creation.
Import Project, Board, List, Card types from ApiClient.
TypeScript.
```

---

## Session 7: Auth Fixture

**Prompt:**
```
Create tests/fixtures/index.ts that exports an extended
Playwright test with one fixture:

apiClient — ApiClient already logged in with TEST_USER
and TEST_PASSWORD from env file. Uses request context
internally and disposes after test.

Then update all the files tests/api/cards.api.spec.ts
to import test from fixtures and remove manual login
code from each test under tests/e2e folder.
```

**Decision:** Auth fixture eliminates repeated `playwrightRequest.newContext()` + `client.login()` boilerplate across API and E2E tests. Single point of change if auth mechanism evolves.

---

## Session 8: CI Pipeline

**Prompt:**
```
Create .github/workflows/e2e.yml

Trigger on:
- push to aditya/e2e-playwright-suite branch only
- workflow_dispatch with input to choose which tier to run:
  options: all, smoke, api, e2e

Three jobs in order: smoke → api → e2e
Each job:
- ubuntu-latest
- Node 20
- Start app with docker compose up -d
- Wait for localhost:3000 to be healthy
- Install deps with pnpm install --ignore-engines
- Install Playwright chromium
- Run the relevant test tier
- Upload HTML report as artifact

Use secrets.TEST_USER and secrets.TEST_PASSWORD.
```

**Decision:** Three separate jobs rather than one sequential run — each tier uploads its own HTML report artifact independently. Fail-fast behavior: API job depends on smoke job, E2E job depends on API job. If smoke fails, pipeline stops immediately.

---

## Session 9: Flakiness Fix — Card ID Extraction

**Issue:** `verifyCardVisible` intermittently failed on `waitForURL(/\/cards\//)` — clicking a card in react-beautiful-dnd sometimes initiates a drag instead of navigation, causing the URL to never change.

**Decision:** Replaced URL-based card ID extraction with direct API lookup.

**Before:**
```typescript
async verifyCardVisible(cardName: string): Promise<string> {
  const card = this.page.getByTitle(cardName).first();
  await expect(card).toBeVisible({ timeout: 10000 });
  await card.click({ force: true });
  await this.page.waitForURL(/\/cards\//, { timeout: 15000 });
  const cardId = this.page.url().split('/cards/')[1].split(/[/?#]/)[0];
  await this.page.goBack();
  return cardId;
}
```

**After:**
```typescript
async verifyCardVisible(cardName: string): Promise<void> {
  const card = this.page.getByTitle(cardName).first();
  await expect(card).toBeVisible({ timeout: 10000 });
}
```

Card ID is now retrieved via `apiClient.getCardByName(boardId, cardName)` after the UI assertion. This eliminates an entire class of flakiness caused by react-beautiful-dnd's drag detection interfering with click navigation.

**Principle applied:** Use the right tool for the right job — the browser verifies UI state, the API provides data reliably.

---

## Summary of AI Usage Pattern

AI tooling was used in three distinct modes throughout this project:

1. **Exploration** — asking Claude Code to read source files and explain API contracts, auth mechanisms, and response shapes before writing any code

2. **Generation** — providing precise prompts with specific method signatures, file references, and web element HTML to generate boilerplate accurately on the first attempt

3. **Debugging** — providing exact error messages and relevant source code to diagnose locator issues, strict mode violations, and timing problems

All decisions about what to test, which features to prioritize, the three-tier architecture, and the API-assisted setup strategy were made before engaging AI tooling.
