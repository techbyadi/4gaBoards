# 4ga Boards — Playwright E2E Test Suite

Focused on validating the card lifecycle with high-signal, CI-friendly tests.

---

## Prerequisites

- Docker + Docker Compose
- Node 20
- pnpm

---

## Setup

```bash
git clone <your-fork-url>
cd 4gaBoards
docker compose up -d
cp .env.example .env
pnpm install --config.engine-strict=false
```

**Environment variables** (`.env`):

| Variable | Default | Description |
|---|---|---|
| `BASE_URL` | `http://localhost:3000` | UI base URL |
| `API_URL` | `http://localhost:3000` | API base URL |
| `TEST_USER` | `demo` | Test user credentials |
| `TEST_PASSWORD` | `demo` | Test user password |

---

## Running Tests

```bash
# Run all tests
npx playwright test

# Run by tier
npx playwright test --grep @smoke
npx playwright test --grep @api
npx playwright test --grep @e2e

# View HTML report
npx playwright show-report
```

---

## Test Architecture

Three tiers, each with a distinct purpose in the CI pipeline:

| Tier | Tag | Purpose |
|---|---|---|
| Release Gate | `@smoke` | Entry-point health and basic workflow validation |
| Contract Layer | `@api` | Backend invariants, fast, no browser |
| Workflow Layer | `@e2e` | Full card lifecycle, UI + API |

API-assisted setup is used in E2E tests to keep them fast and focused on the behavior under test rather than setup complexity.

See `TEST_PLAN.md` for full test scenarios, infrastructure details, and coverage rationale.

---

## CI

GitHub Actions runs on every push to `aditya/e2e-playwright-suite` and executes tests by tier — smoke → API → E2E — with fail-fast behavior. If smoke fails, the pipeline stops immediately. Trace and screenshots are captured on failure and uploaded as downloadable artifacts.

Manual trigger is available via the Actions tab with a tier selector (all / smoke / api / e2e).

### CI Setup (GitHub Secrets)

Add these secrets to your repository before running CI:

**GitHub repo → Settings → Secrets and variables → Actions → New repository secret**

| Name | Value |
|---|---|
| `TEST_USER` | `demo` |
| `TEST_PASSWORD` | `demo` |
