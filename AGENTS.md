# AGENTS.md — 4ga Boards Test Suite

This file tells AI coding agents how to work on this repository's test suite.
Read this fully before writing any code.

---

## What This Repository Is

4ga Boards is an open-source Kanban project management application.
The core domain model is: **Project → Board → List → Card → Tasks / Comments / Attachments / Labels**
The card is the primary business object. The test suite is centered on card lifecycle integrity.

---

## Application Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Redux, Redux-Saga, React Router 7 |
| Backend | Sails.js (Express), Waterline ORM |
| Database | PostgreSQL |
| Real-time | Socket.IO |
| Auth | JWT stored in HttpOnly cookie via Passport.js |
| Package manager | pnpm |

**Ports:**
- UI: `http://localhost:3000`
- API: `http://localhost:3000`

**Default credentials:**
- Username: `demo`
- Password: `demo`

---

## Auth Mechanism

Authentication uses cookie-based JWT, not Bearer tokens.

- Login via `POST /api/access-tokens` with `emailOrUsername` and `password`
- Server returns JWT in HttpOnly cookie
- All subsequent requests send the cookie automatically
- Logout via `DELETE /api/access-tokens/me`
- In Playwright, persist auth state using `browser.storageState()` — do not manually set Authorization headers

---

## Key API Endpoints

| Resource | Endpoints |
|---|---|
| Auth | `POST /api/access-tokens`, `DELETE /api/access-tokens/me` |
| Projects | `GET/POST /api/projects`, `GET/PATCH/DELETE /api/projects/:id` |
| Boards | `POST /api/projects/:projectId/boards`, `GET/PATCH/DELETE /api/boards/:id` |
| Board Export | `GET /api/boards/:id/export` |
| Lists | `POST /api/boards/:boardId/lists`, `PATCH/DELETE /api/lists/:id` |
| Cards | `POST /api/lists/:listId/cards`, `GET/PATCH/DELETE /api/cards/:id` |
| Tasks | `POST /api/cards/:cardId/tasks`, `PATCH/DELETE /api/tasks/:id` |
| Comments | `GET/POST /api/cards/:cardId/comments`, `PATCH/DELETE /api/comments/:id` |
| Actions | `GET /api/cards/:cardId/actions` |

**Important:** The app uses soft deletes (`deletedAt` timestamp). Do not assume deleted entities return 404 — verify the actual response shape before asserting.

**Attachments** use `multipart/form-data`, not JSON. Handle accordingly in ApiClient.

---

## Test Suite Architecture

The suite lives entirely inside the `tests/` directory. It follows a three-tier architecture defined in `TEST_PLAN.md`.

```
tests/
  api/          ← Tier 2: Contract layer, pure API tests, no browser
  smoke/        ← Tier 1: Release gate, smoke + UI validation tests
  e2e/          ← Tier 3: Workflow layer, full E2E tests UI + API
  fixtures/     ← Shared auth fixture and test setup
  helpers/      ← ApiClient.ts and DataFactory.ts
  page-objects/ ← LoginPage.ts, BoardPage.ts, CardModalPage.ts
```

**CI execution order:** smoke → api → e2e

---

## Infrastructure Components to Build

### tests/helpers/ApiClient.ts
Typed wrapper around Playwright's `APIRequestContext`.
- Handles cookie-based auth via storageState
- Base URL reads from `API_URL` environment variable
- Methods: `login()`, `createProject()`, `createBoard()`, `createList()`, `createCard()`, `createTask()`, `createComment()`, `deleteCard()`, `getCard()`, `getCardActions()`, `exportBoard()`
- Returns typed responses, not raw Response objects
- Never hardcode URLs or credentials

### tests/helpers/DataFactory.ts
Creates isolated, deterministic test data.
- All names use timestamp suffix for uniqueness: `Test Card ${Date.now()}`
- Methods mirror ApiClient but return the created entity directly
- Used in `beforeAll` hooks for test setup
- Cleanup happens in `afterAll` hooks

### tests/fixtures/index.ts
Playwright fixtures extending base test.
- `authenticatedRequest` — APIRequestContext with valid session cookie
- `authenticatedPage` — Page with valid browser session via storageState
- Auth happens once per suite, not per test

### tests/page-objects/LoginPage.ts
- `goto()` — navigate to /login
- `login(username, password)` — fill and submit login form
- `verifyLoggedIn()` — assert board page is visible

### tests/page-objects/BoardPage.ts
- `openAddBoardModal()` — click Add Board button
- `submitEmptyBoardName()` — submit form with empty name
- `verifyBoardNameError()` — assert error state and field focus
- `createBoard(name)` — full board creation flow
- `openCard(name)` — click card to open modal
- `addCardToList(listName, cardName)` — add card via composer

### tests/page-objects/CardModalPage.ts
- `addTask(taskName)` — add task inside card modal
- `addComment(comment)` — add comment inside card modal
- `addLabel(labelName)` — add label inside card modal
- `addAttachment(filePath)` — add attachment via file input
- `moveToList(listName)` — move card via list dropdown
- `completeTask(taskName)` — check task checkbox
- `deleteCard()` — delete card from modal
- `close()` — close modal

---

## Coding Conventions

**TypeScript:** All files must be TypeScript. No JavaScript.

**No hardcoded values:** All URLs, credentials, and timeouts come from environment variables or `playwright.config.ts`.

**Locator priority:**
1. `getByRole` — preferred for interactive elements
2. `getByLabel` — for form fields with labels
3. `getByPlaceholder` — for inputs with placeholder text
4. `getByText` — for readable text content
5. `getByTestId` — only if stable test ids exist
6. CSS selectors — last resort only, document why

**Never use XPath.**

**Assertions:**
- Always assert actual behavior, not just HTTP status codes
- For API tests: assert response body fields, not just status
- For UI tests: assert error states, field focus, visible content
- For E2E tests: assert backend state via API after UI action

**Test data:**
- Always use DataFactory for setup
- Always clean up in `afterAll`
- Never depend on demo data existing
- Never share state between tests

**Timeouts:**
- API tests: 10s
- Smoke tests: 20s
- E2E tests: 60s

---

## Environment Variables

```
BASE_URL=http://localhost:3000
API_URL=http://localhost:3000
TEST_USER=demo
TEST_PASSWORD=demo
```

These are read in `playwright.config.ts`. Never hardcode these values in test files.

---

## What NOT to Touch

- `server/` — do not modify any backend source files
- `client/` — do not modify any frontend source files
- `docker-compose.yml` — do not modify
- Any existing files outside the `tests/` directory except:
  - `playwright.config.ts` — create/modify this
  - `AGENTS.md` — this file
  - `TEST_PLAN.md` — already exists
  - `.github/workflows/e2e.yml` — create this

---

## Reference

- Full test plan and scenarios: `TEST_PLAN.md`
- API routes: `server/config/routes.js`
- Controllers: `server/api/controllers/`
- Helpers: `server/api/helpers/`
