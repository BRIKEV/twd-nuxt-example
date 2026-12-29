# TWD Project Patterns

## Project Configuration

- **Framework**: Nuxt 4 (Vue 3)
- **Vite base path**: /
- **Dev server port**: 3000
- **App URL**: http://localhost:3000
- **Dev command**: npm run dev
- **Default branch**: main
- **Entry point**: none — `twd()` is registered under `vite.plugins` in `nuxt.config.ts`
- **Public folder**: public/
- **Test lint**: npm run lint:twd
- **Closing run**: full suite

### Runner Commands

twd-cli drives its own headless browser and starts the dev server from `webServer` in `twd.config.json` (`npm run dev:ci`) when `http://localhost:3000` is not already answering.

```bash
# Run all tests
npm run test:ci

# Run specific tests by name (matches "suite > test", case-insensitive; repeatable)
npx twd-cli run --test "should list the todos"
npx twd-cli run --test "should create" --test "should delete"

# Only the tests this branch added or changed
npx twd-cli run --changed-since origin/main

# Record a run to video (one clip per matched test, needs ffmpeg)
npx twd-cli run --record --test "should create a todo"

# Lint TWD tests, applying the safe fixes (no dev server needed)
npx twd-lint --fix
```

Every run writes `.twd/report/`: `run.json` (the result), `summary.md` and `index.html`. The folder is replaced on each run.

Nuxt dev compiles routes on first request, so the first visit to a route such as `/todos` can be slower on a cold server.

## Standard Imports

```typescript
import { twd, userEvent, screenDom, expect } from "twd-js";
import { describe, it, beforeEach, afterEach } from "twd-js/runner";
```

Tests live in `app/twd-tests/` and match `/**/*.twd.test.ts`.

## Visit Paths

Base path is `/`:

```typescript
await twd.visit("/");
await twd.visit("/todos");
```

## Standard beforeEach / afterEach

`resetClient` (`app/twd-tests/reset.ts`) clears the mock rules, `useFetch`/`useAsyncData` data and `useState`:

```typescript
import { resetClient } from "./reset";

beforeEach(resetClient);

afterEach(() => {
  twd.clearRequestMockRules();
});
```

`useState` keeps its value between tests, so it needs the reset. `useFetch` data is dropped by Nuxt when the page is left, and `twd.visit()` always leaves it.

Suites that use the real SQLite backend also reset the database:

```typescript
beforeEach(async () => {
  resetClient();
  await fetch("/api/__test/reset", { method: "POST" });
});
```

## Nuxt behaviour to know

- Tests can import composables from `#imports`.
- Mocks only see browser requests. `twd.visit()` navigates in the browser, so `useFetch` runs there. The first page load renders on the server with real data.
- `$fetch` and `useFetch` repeat a GET once after a 500, so one failed load is two requests.
- After a create or delete the page loads the list again: mock `GET /api/todos` with the new list before the click.

## API Service Types

Server routes live in `server/api/` (Nitro); queries and schema in `server/utils/`. JSON mocks live in `app/twd-tests/mocks/`.

## Contract Validation

`twd.config.json` validates mocks under `/api` against `contracts/todos-3.0.json` in strict `error` mode. Error mocks need the whole Nitro error body: `error`, `url`, `statusCode`, `statusMessage` and `message`.

## CSS / Component Library

- **Library**: Tailwind CSS v4 (via `@tailwindcss/vite`)

## Portals and Dialogs

Use `screenDomGlobal` instead of `screenDom` for elements rendered in portals (modals, dropdowns, tooltips):

```typescript
import { screenDomGlobal } from "twd-js";
const modal = screenDomGlobal.getByRole("dialog");
```
