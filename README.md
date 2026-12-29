# TWD + Nuxt: a mini tutorial

A small todo app built with [Nuxt 4](https://nuxt.com/), with server routes and SQLite, and tested with [TWD (Test While Developing)](https://twd.dev/). Use it to see what TWD gives you, one step at a time.

![TWD sidebar next to a Nuxt todo app: one test marks a todo as done and assigns it in the details panel, and then all 16 tests run and pass](docs/twd-sidebar.gif)

Those are real tests, clicking through the real app in the browser. Most of them mock the API, and one suite uses the real server routes and database.

| Step | What you get |
|---|---|
| [1. Watch tests in the browser](#1-watch-tests-in-the-browser) | A sidebar next to your app that runs tests while you code |
| [2. Read a test](#2-read-a-test) | Mock the API, use the page, check the result |
| [3. What is special about Nuxt](#3-what-is-special-about-nuxt) | Server rendering, state between tests, the real backend |
| [4. Run them headlessly](#4-run-them-headlessly) | The same tests in the terminal, ready for CI |
| [5. Contract testing](#5-contract-testing) | Mocks that cannot drift from your OpenAPI spec |
| [6. Code coverage](#6-code-coverage) | Which lines your tests never reach |
| [7. Video of a test](#7-video-of-a-test) | A clip for whoever reviews your pull request |
| [8. All of it in CI](#8-all-of-it-in-ci) | Two short GitHub Actions workflows |

## Start

```sh
npm install
npm run dev
```

Open <http://localhost:3000>. The TWD sidebar is on the left.

There is no database to start. SQLite is a file, `.data/todos.sqlite`, created with three todos on the first request. To start again, stop the server and run `rm -rf .data`.

`better-sqlite3` is a native module. If you change your Node version, run `npm rebuild better-sqlite3`.

## 1. Watch tests in the browser

In the sidebar:

- Press **Run All**, or the play button next to one test.
- Set **Speed** to 300 or 600 ms to follow each step.
- Click through the log of a test to see every query, event and assertion.

Now edit [`app/twd-tests/todos.twd.test.ts`](app/twd-tests/todos.twd.test.ts) and save. The page reloads with your change, ready to run again.

The setup has two parts. The first is the plugin, in [`nuxt.config.ts`](nuxt.config.ts):

```ts
vite: {
  plugins: [
    twd({
      testFilePattern: '/**/*.twd.test.ts',
      serviceWorkerUrl: '/mock-sw.js',
      search: true, // filter box
      pace: true, // speed selector
    }),
    twdTestHmr(),
  ],
},
```

`serviceWorkerUrl` is needed because Nuxt serves Vite under `/_nuxt/`, and a worker there cannot control your pages. `twdTestHmr` is a small plugin in the same file. It reloads the page when a test changes, which Vite does not do here.

The second part is the script, in [`app/app.vue`](app/app.vue). Nuxt renders its own HTML, so the plugin cannot add it for you:

```ts
if (import.meta.dev) {
  useHead({
    script: [{ src: '/_nuxt/@id/virtual:twd/init', type: 'module' }],
  })
}
```

None of this is in the production build.

## 2. Read a test

Most tests have three parts: mock, act and check. This is a shorter version of one in `todos.twd.test.ts`:

```ts
it("should delete a todo", async () => {
  // 1. Mock the API, always before the visit
  await twd.mockRequest("getTodos", {
    method: "GET",
    url: "/api/todos",
    response: todos,
    status: 200,
  });
  await twd.mockRequest("deleteTodo", {
    method: "DELETE",
    url: "/api/todos/2",
    response: { success: true },
    status: 200,
  });

  // 2. Use the page as a person would
  await twd.visit("/todos");
  await userEvent.click(
    await screenDom.findByRole("button", { name: "Delete Book the meeting room" }),
  );

  // 3. Check what happened
  await twd.waitForRequest("deleteTodo");
});
```

The queries come from [Testing Library](https://testing-library.com/docs/queries/about/), so they find elements by role, label or text.

More: [writing tests](https://twd.dev/writing-tests) and [API mocking](https://twd.dev/api-mocking).

## 3. What is special about Nuxt

**Mocks work in the browser, not on the server.** The first page you open is rendered on the server, with the todos from SQLite. `twd.visit()` then navigates in the browser, so `useFetch` runs there and gets your mock.

**State can survive between tests.** The page is not reloaded between tests, so a `useState` value set in one test is still there in the next one. Nuxt drops `useFetch` data when you leave the page, but a custom `getCachedData` can keep it. [`app/twd-tests/reset.ts`](app/twd-tests/reset.ts) clears both, and runs in every `beforeEach`. Tests can import from `#imports`, like the app does:

```ts
import { twd } from "twd-js";
import { clearNuxtData, clearNuxtState } from "#imports";

export function resetClient() {
  twd.clearRequestMockRules();
  clearNuxtData();
  clearNuxtState();
}
```

**A failed GET is sent twice.** `useFetch` and `$fetch` try a GET again after a 500. Keep the failing mock in place until the error is on the page.

**Unknown routes must stay in the browser.** To visit the page it is already on, `twd.visit()` first goes to a route that does not exist. Newer Nuxt versions (seen in 4.7) ask the server for unknown routes, and then the page is not created again. `nuxt.config.ts` turns that off, only in development:

```ts
$development: {
  experimental: { serverPathFallback: false },
},
```

**You can also test the real backend.** [`todosBackend.twd.test.ts`](app/twd-tests/todosBackend.twd.test.ts) has no mocks: it goes through the server routes to SQLite. Before each test it calls `POST /api/__test/reset`, which restores the three first todos. That route answers 404 in production.

```ts
beforeEach(async () => {
  resetClient();
  await fetch("/api/__test/reset", { method: "POST" });
});
```

Running the tests therefore resets your local `.data/todos.sqlite`.

## 4. Run them headlessly

```sh
npm run test:ci
```

[`twd-cli`](https://twd.dev/ci-execution) starts the dev server, runs the tests in headless Chrome and stops the server. It writes a report to `.twd/report/index.html`.

Some useful options:

```sh
# Only the tests whose name matches
npx twd-cli run --test "create a todo"

# Look for flaky tests: slow down the CPU and repeat
npx twd-cli run --cpu-throttle 6 --repeat 5
```

Lint the tests in seconds, without a browser:

```sh
npm run lint:twd
```

## 5. Contract testing

A mock can be wrong and the test still passes. To avoid that, `twd-cli` checks every mock against [`contracts/todos-3.0.json`](contracts/todos-3.0.json), the OpenAPI spec of the routes in `server/api/todos`.

Try it. In [`app/twd-tests/mocks/todos.json`](app/twd-tests/mocks/todos.json), add a field to the first todo that the API does not have:

```diff
  "title": "Write the release notes",
+ "rocket": true,
  "done": false,
```

Run `npx twd-cli run --test "should list the todos"`. The test still passes, but the run now fails:

```
MOCK ✗ GET /todos (200) — mock "getTodos" — in "Todos page (mocked API) > should list the todos with their status"
  → response[0].rocket: unexpected property "rocket"
```

The setup is in [`twd.config.json`](twd.config.json):

```json
"contracts": [
  {
    "source": "./contracts/todos-3.0.json",
    "baseUrl": "/api",
    "mode": "error",
    "strict": true
  }
]
```

Error responses are in the spec too, so an error mock needs the same body that Nitro sends for `createError()`.

More: [contract testing](https://twd.dev/contract-testing).

## 6. Code coverage

`npm run test:ci` also collects coverage. Print it, or open it as a page:

```sh
npm run collect:coverage:text
npm run collect:coverage:html   # then open coverage/index.html
```

If `npm run dev` is still running, stop it first. `twd-cli` would use that server, which has no coverage turned on.

This measures the code that runs in the browser: pages and components. The server routes are not included, even when the tests call them. The `--extension=.vue` option in those scripts matters: without it, `nyc` leaves the `.vue` files out.

More: [coverage](https://twd.dev/coverage).

## 7. Video of a test

```sh
npx twd-cli run --record --test "create a todo"
```

This needs [ffmpeg](https://ffmpeg.org/) 8 or later. The clip is saved in `.twd/report/recordings/`, without the sidebar.

In a pull request, add the `record` label. The recording workflow then records the tests the branch added and comments a link to the videos. See it in [#2](https://github.com/BRIKEV/twd-nuxt-example/pull/2), which adds tabs, a search and a details panel to the todos.

The size and speed of the clips are under `record` in `twd.config.json`.

This is the clip of the test that edits a todo:

![Clip of a TWD test in a Nuxt app: it opens a todo, sets it to Done, picks Priya, saves, and the tab counts change](docs/todo-details.gif)

More: [recording](https://twd.dev/recording).

## 8. All of it in CI

| Workflow | When it runs | What it does |
|---|---|---|
| [`ci.yml`](.github/workflows/ci.yml) | Pushes and pull requests to `main` | Lints and runs the tests, comments the contract report on the pull request and prints the coverage |
| [`twd-record.yml`](.github/workflows/twd-record.yml) | A pull request gets the `record` label | Records the tests the branch added and comments a link to the videos |

## Project structure

```
contracts/               # OpenAPI spec the mocks are checked against
app/
├── app.vue              # Header, and the script that loads TWD in development
├── pages/               # Home and Todos
├── components/          # The details panel of a todo
├── assets/css/          # Tailwind CSS v4 theme
└── twd-tests/           # TWD tests, their mocks and the reset
server/
├── api/todos/           # GET, POST, PATCH and DELETE
├── api/__test/          # Database reset, only in development
└── utils/               # SQLite connection and queries
shared/utils/            # The team, used by the form and by the API
twd.config.json          # twd-cli: dev server, contracts, coverage and recording
```

## Other commands

| Command | What it does |
|---|---|
| `npm run build` | Builds for production, without TWD or its service worker |
| `npm run preview` | Serves the production build |

In production the SQLite file is created in the folder where the server runs.

## Learn more

- [TWD documentation](https://twd.dev/) and its [Nuxt setup](https://twd.dev/frameworks#nuxt)
- [Nuxt documentation](https://nuxt.com/docs)
- The same idea in other frameworks: [Vue](https://github.com/BRIKEV/twd-vue-example), [Solid](https://github.com/BRIKEV/twd-solid-example), [VanJS](https://github.com/BRIKEV/twd-vanjs-example) and [Angular](https://github.com/BRIKEV/twd-angular-example)
