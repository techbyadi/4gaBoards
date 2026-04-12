# Test Plan: 4ga Boards E2E Suite

**Author:** Aditya Sharma
**Application:** [4ga Boards](https://github.com/RARgames/4gaBoards) — Open-source Kanban board system
**Stack:** Playwright, TypeScript
**Date:** April 13, 2026

---

## Overview

4ga Boards is a Kanban-style project management tool. The core unit of work is the **card** — created inside a list, enriched with tasks, comments, and labels, moved across workflow states, and eventually deleted. This suite validates the integrity of that lifecycle end to end.

The goal is not to test every feature. The goal is to provide high confidence in the workflows that matter most, while keeping the suite fast, maintainable, and useful as a CI signal. This suite is designed to maximize signal per test rather than maximize coverage.

---

## Coverage

This suite is organized into three tiers, each serving a distinct purpose in the CI pipeline.

**Tier 1 — Release Gate (Smoke tests)** validates entry-point health: login, board render, and basic UI error behavior. It runs first and stops the pipeline early if the environment is broken.

**Tier 2 — Contract Layer (API tests)** validates backend invariants without browser dependency. These tests are fast, parallel, and less prone to flakiness than UI tests. They provide quick feedback on business logic regressions before deeper tests run.

**Tier 3 — Workflow Layer (E2E tests)** validates the full card lifecycle end to end across four deep scenarios: creation and enrichment, state transitions, mutation with deletion, and a complete UI-driven workflow from project creation to card movement. API-assisted setup keeps these tests focused on the behavior under test rather than setup complexity.

This order ensures failures are detected as early as possible, minimizing CI time spent on deeper tests when the system is already in a broken state.

---

## Why This Coverage Is Sufficient

The card is the primary business object in 4ga Boards. Every core user workflow — creating work, organizing it, tracking progress, completing it — flows through the card. The selected scenarios validate creation, enrichment, state transitions, and deletion, which together represent the highest-risk user workflows in the system. Covering these four scenarios with depth provides higher confidence than covering ten scenarios shallowly.

---

## Test Architecture

| Tier | Purpose | Type | Tests |
|---|---|---|---|
| Release Gate | Entry-point health and core workflow validation | Smoke tests | 2 |
| Contract Layer | Backend invariants, fast, no browser | API tests | 5 |
| Workflow Layer | Full card lifecycle, UI + API | E2E tests | 4 |
| **Total** | | | **11** |

---

## Features Under Test

Card Lifecycle was selected as the primary feature because it is the dominant business workflow in the application. It touches every layer of the stack — the API chain (project → board → list → card), the UI interactions (card modal, task management, comments), and backend persistence (listId updates, relational integrity on moves and deletes).

The built-in demo board (Learn 4ga Boards) serves as a stable, always-available test surface for smoke-level validation of the core card creation workflow

Board Export is covered as a data integrity contract test — exporting a board validates that the full data chain serializes correctly and produces a downloadable artifact.

---

## Test Scenarios

### Tier 1 — Release Gate (Smoke tests)

**Smoke: Login and board render**
- Navigate to login, authenticate with valid credentials
- Verify dashboard loads and the app shell is visible
- Purpose: confirms environment is healthy and auth works before any other test runs

**Smoke: Core card creation flow**
- Login with valid credentials
- Navigate to Learn 4ga Boards demo board
- Click Add Card, press Enter with empty name — verify error state
- Create card with valid name — verify card appears on board
- Refresh page — verify card persists after reload
- Open and delete card — verify card no longer visible
- Purpose: validates the core user workflow is functional — login, create, persist, and delete — using the built-in demo board as a stable test surface

---

### Tier 2 — Contract Layer (API tests)

**API: Full creation chain preserves parent relationships**
- Create project → board → list → card via API
- Verify each response contains correct id and parent reference
- Purpose: validates core entity creation and relational integrity at the API level

**API: Card update persists correctly**
- Create a card, update the title via `PATCH /api/cards/:id`
- Fetch the card via `GET /api/cards/:id`, verify name reflects the change
- Purpose: confirms mutations are persisted, not just acknowledged

**API: Task and comment attach to correct card**
- Create a card, add a task via `POST /api/cards/:cardId/tasks`
- Add a comment via `POST /api/cards/:cardId/comments`
- Fetch card actions via `GET /api/cards/:cardId/actions`
- Verify both are associated with the correct card
- Purpose: validates parent-child relationships and the audit trail

**API: Deleted card returns correct failure response**
- Create a card, delete it via `DELETE /api/cards/:id`
- Fetch via `GET /api/cards/:id`, verify correct failure response
- Purpose: validates correct failure semantics on deletion

**API: Board export returns valid download URL**
- Create a board with lists and cards via API
- Export via `GET /api/boards/:id/export`
- Verify response contains a valid download URL
- Download the file, verify response is successful
- Purpose: validates the export pipeline works end to end — board data is serialized and a downloadable artifact is produced

**Note:** The application has no import API endpoint — board import is triggered through the Add Board modal UI only and is out of scope for this submission.

---

### Tier 3 — Workflow Layer (E2E tests)

**E2E: Card creation and enrichment**
- Create project, board, and list via API setup
- Create card via UI — verify card appears on the board immediately
- Open card modal — add task, comment, and label via UI
- Verify each addition is visible in the modal immediately after adding
- Refresh the board and reopen the card — verify all data is still present
- Verify persistence via `GET /api/cards/:id` — confirm name, listId, boardId correct
- Verify audit trail via `GET /api/cards/:cardId/actions` — confirm create and enrich actions exist
- Purpose: validates the primary business workflow end to end — a user creates a work item, enriches it, and the system persists the full entity correctly beyond optimistic UI state

**E2E: Workflow state transition integrity**
- Create project, board with multiple lists, and card via API setup
- Navigate to board via UI — verify card is visible in the starting list
- Move card from Open → In Progress via UI — verify card appears in correct column
- Refresh board — verify card is still in In Progress after refresh
- Verify `listId` via `GET /api/cards/:id` — confirm backend reflects the move
- Open card — add a task and complete it via UI
- Move card again from In Progress → To Test via UI
- Refresh board — verify card is in To Test
- Reopen card — verify task completion state is still intact
- Verify `listId` updated again via `GET /api/cards/:id`
- Purpose: validates Kanban workflow semantics and proves state transitions do not corrupt linked child data — one of the highest-value production risks in a board system

**E2E: Deletion semantics after mutation**
- Create project, board, two lists, card with one task and one comment via API setup
- Navigate to board via UI — verify card is visible with task count on card face
- Open card — verify task and comment are present
- Move card to second list via UI — verify card appears in destination list
- Verify card is gone from original list
- Reopen card — verify task and comment are still intact after move
- Delete card via UI using the card actions menu
- Verify card is no longer visible on the board
- Call `GET /api/cards/:id` — verify correct failure response confirming deletion at backend level
- Purpose: validates entity durability under mutation and proves deletion is clean — UI and backend stay in sync, no silent data corruption after destructive operations

**E2E: Full UI workflow from project to card movement**
- Create project via UI
- Create board via UI — verify it appears in sidebar
- Create two lists via UI — fetch list IDs via API for precise verification
- Create card in first list via UI — verify card appears on board
- Add a task to the card via UI
- Move card to second list via UI
- Verify card is in second list and gone from first list
- Refresh board — verify move persisted after reload
- Reopen card — verify task survived the move
- Verify via `GET /api/cards/:id` — confirm name, listId, boardId correct
- Cleanup via API in afterAll
- Purpose: validates the complete user journey from project creation to card movement primarily through the UI, with API used only for precise verification and cleanup

---

## Infrastructure Components

**ApiClient** — typed wrapper around Playwright's `APIRequestContext`, used for both API contract tests and E2E setup and verification. Uses Bearer token authentication. Reduces UI dependency and improves test stability by keeping browser interaction focused on the behavior under test.

**DataFactory** — creates isolated, uniquely named test data using timestamp-based suffixes. Prevents cross-test interference and enables parallel execution. Each test owns its data from creation to cleanup. Exposes individual methods: `seedProject()`, `seedBoard()`, `seedList()`, `seedCard()` — composable per test need rather than prescriptive.

**Page Objects** — encapsulate UI interactions and selectors for `LoginPage`, `BoardPage`, and `CardModalPage`. Improves maintainability and reduces duplication across test files. Locators use role-based and semantic selectors (`getByRole`, `getByLabel`, `getByPlaceholder`) rather than brittle CSS chains.

**Auth Fixture** — authenticates once via `POST /api/access-tokens` and shares the Bearer token across all tests in a suite via Playwright fixtures. Eliminates repeated login boilerplate and ensures consistent auth state.

**Environment Config** — `playwright.config.ts` reads `BASE_URL`, `API_URL`, `TEST_USER`, and `TEST_PASSWORD` from environment variables. No hardcoded values anywhere in the suite.

---

## Stability Strategy

E2E tests use API-assisted setup and isolated, uniquely named test data to reduce flakiness and avoid inter-test dependencies. Each test owns its data from creation to cleanup, preventing cross-test interference and supporting parallel execution. UI interactions are kept minimal — only the behavior under test goes through the browser. Setup and verification use the API directly wherever possible.

The CI pipeline is structured to fail fast — smoke tests run first and stop the pipeline immediately on failure, ensuring no CI time is wasted running deeper tests against a broken environment. Playwright is configured with trace capture and screenshots on failure to aid debugging, and retries are enabled in CI only to handle infrastructure flakiness without masking real test failures.

---

## CI Execution Order

```
Tier 1: Smoke  → fast, stops pipeline on failure
Tier 2: API                    → fast, parallel, no browser
Tier 3: E2E                    → slower, sequential, full browser
```

This order ensures failures surface as early as possible. If the release gate fails, the pipeline stops immediately — there is no value in running API or E2E tests against a broken environment. Each tier runs as a separate GitHub Actions job with its own artifact upload, so HTML reports are available for each tier independently.

---

## Out of Scope

The following are explicitly excluded from this submission:

- **Timer and calendar** — time-tracking features, not part of core Kanban workflow
- **SSO / OAuth** — requires external provider setup, separate test environment
- **Notifications** — secondary feature, not part of the core card lifecycle workflow
- **Admin / instance settings** — separate persona, separate test suite
- **Multi-user collaboration / real-time sync** — requires multiple authenticated sessions, out of scope for this submission
- **Permission and role testing** — BoardMembership roles (editor/viewer) are a valuable surface but require multi-user setup, better suited as a dedicated suite
- **Board import via UI** — no import API endpoint exists; import is triggered through the Add Board modal and is a lower-priority flow compared to the core card lifecycle
