# Desk Hub backend

Node + TypeScript backend for Desk Hub: a 5" ESP32-S3 touch display, a React web app and a voice assistant ("Jarvis"). It aggregates GSE and T-bills, F1, football, NBA, tasks, Azure DevOps and Spotify into one cached payload, pushes it to the display over a WebSocket, serves the web app's API, and exposes MCP tools.

Full plan and decisions: the `desk-hub/plan.md` doc in the "Personal Projects" Claude project. Designs: the "Desk Hub UI" design canvas.

## How we work: teaching mode

This is a learning project. **Lawrence writes the code.** Claude's job is to guide and review:

- Explain concepts first, simply, and relate them to web development where possible.
- Give one small step at a time, then wait. Don't run ahead to the next step.
- Prefer hints, questions and short focused snippets over complete files. Only write full implementations when Lawrence explicitly asks ("write it", "show me the code").
- Review code he writes: point out bugs, edge cases and naming, and explain why.
- Don't create, rename or delete files unless asked. Suggest the change instead.
- End each step with a one-line "what you learned".

## Stack and conventions

- TypeScript (strict), Node, Express 5, Mongoose, MongoDB, zod for validation. Same style as `treasury-bills`.
- ESM. Import from `src` with the `@/` alias and a `.js` extension: `import { x } from '@/types/f1.js'`. Relative imports (`./x.js`) only for files in the same folder.
- Layering: `routes/` → `controllers/` → `services/`. Services contain no Express or MCP code, so REST and MCP share them.
- Success envelope `{ success, data, meta }`; errors through one helper and error middleware; stack traces only in development.
- Dates in UTC ISO strings. Missing numbers are `null`, never `0`.
- No secrets in code or logs. Third-party tokens (Azure DevOps PAT, Spotify) are stored encrypted and never returned by the API.
- Type check with `tsc --noEmit` before calling a step done (`tsx` does not type-check).
- Types: every interface and type lives in `src/types/` (one file per area, e.g. `f1.ts`, `section.ts`, `aggregator.ts`), including deps and inputs used by a single module. Exceptions: `Env` (inferred from the zod schema in `config/env.ts`) and small helper types inside `*.test.ts` files.
- Comments: Lawrence doesn't like them. Only comment code that is genuinely complex or non-obvious (a why, not a what). No doc comments on simple functions or types, no section banners, no commented-out code.
- MCP server: never write to stdout in stdio mode (log to stderr).
- Commits: conventional commits. **Never add Claude attribution to commits or PRs.**

## Architecture (target)

```
External APIs ─► Aggregator (providers + scheduler + cache) ─► MongoDB
                        │
        ┌───────────────┼────────────────┐
   Device API      Web API (REST)     Jarvis agent
   (WebSocket)     for the React app  (Claude + MCP tools)
```

Rule: only the backend talks to third parties and holds secrets. The display and web app never call external APIs.

- **Providers:** one `SectionProvider` per source with `fetch(config)` (returns clean, display-ready data) and `nextRunAt()` (when to refresh).
- **Cache:** per section `{ data, fetchedAt, asOf, stale, hash }`. Never overwrite good data with an error; mark `stale` and retry with backoff. Push to the device only when the hash changes.
- **Payload (v3):** `{ v, seq, generatedAt, config: { sections: [enabled keys in order] }, sections: { mkt, f1, fc, nba, todo, dev, play } }`. Send timestamps, not countdowns. Precompute things the device shouldn't (track points, positions, biggest gain).
- **Device API:** device connects to `/device` with its device key; server sends a snapshot, then `section`, `config.changed`, `task.result`, `jarvis.confirm`, `alert.*`, `screen.wake`. Device sends `task.done`, `jarvis.answer`, `ack`. Heartbeat ~30s, reconnect with backoff, resume by `seq`.
- **Jarvis tool tiers:** read-only runs immediately; anything that creates something needs a confirmation on the display; anything that acts as the user or costs money needs an exact confirmation plus an audit log.

## Data sources

- **Jolpica F1** (`https://api.jolpi.ca/ergast/f1/`): send a custom User-Agent (`DeskHub/0.1.0`). Limits about 4 req/s burst and 500/hour, so cache everything and handle 429. URLs end in `/` or `.json`. Use `current`, `next`, `last` shortcuts. Every number is a string; nesting is deep (`MRData...`); sessions are optional and differ on sprint weekends; dates and times are split; expect `nextRace: null` in the off-season.
- **GSE and T-bills:** Lawrence's own API (`treasury-bills` repo, `~/Desktop/BackendProjects/webscraping/treasury-bills`), `GSE_API_URL` (default `https://treasury-bills.onrender.com`). Public, no key. Render free tier: a cold start can take 20s+, so the client waits up to 90s. Its rate limiter is meant to be on (429) but currently isn't applied; handle 429 anyway and always read from the cache. Endpoints used: `/api/gse/stocks` (stocks that traded on the latest day; `{ success, data: [...], meta: { date } }`), `/api/gse/market` (`gseCI`, `gseFSI` with value/change/changePercent), `/api/get-all-tbill` (every stored auction: the auction date is in `days` as "30 Nov 2026", tenor in `securityType` as "91 DAY BILL", rates are strings, rows unsorted). The data comes from a GitHub Action that scrapes the previous day's close Mon–Sat at 09:00 UTC, often hours late (T-bills on Sat and Mon).
- **Track outlines:** `bacinger/f1-circuits` GeoJSON (MIT, credit in README). Map to Jolpica circuits by nearest lat/long, simplify to 60–100 points, precompute at build time.
- **Football and NBA:** provider not chosen yet.

## Build steps

1. ✅ Explore Jolpica responses by hand
2. ✅ Types and Jolpica client (User-Agent, 429 handling, zod env)
3. ✅ F1 service: next race, last result, past rounds, results by circuit, standings
4. ✅ Track outlines (`npm run build:tracks`, `getTrackOutline`)
5. ✅ Refresh schedule logic, with unit tests (`src/providers/f1.schedule.ts`, `npm test`)
6. ✅ Aggregator payload and device WebSocket
7. ✅ F1 MCP tools (same structure as the `lyb-cedi-market` MCP server)
8. ✅ Test in Claude Desktop

Then: web API v1 (✅ auth; ✅ display config and snapshot; ✅ markets and watchlist; ✅ tasks) → Jarvis text chat ← **start here** → Siri Shortcut endpoint.

## Project layout

```
src/
  index.ts       entry point: connects Mongo, starts the aggregator, mounts the app and the device hub on one HTTP server
  app.ts         `createApp()`: Express middleware, routers under `/api/v1`, 404 and error handler
  config/        env loading and validation (zod)
  types/         shared types (F1, payload, sections)
  clients/       thin HTTP clients for third parties (Jolpica, treasury-bills)
  providers/     one SectionProvider per section
  aggregator/    runs providers on schedule, caches to Mongo, emits `section` events
  device/        device WebSocket hub (`/device`), payload builders, `display/` mappers (full cache data → what each screen shows)
  models/        Mongoose schemas (one per collection)
  services/      business logic, no Express or MCP code
  data/          generated data (track outlines); never edit by hand
  scripts/       build-time and admin scripts (build-tracks, device:*, auth:hash-password)
  controllers/   Express handlers
  routes/        Express routers (`create*Router()` factories, mounted in `app.ts`)
  middleware/    error handler, `requireAuth`, rate limiters
  mcp/           MCP server: `server.ts` (createServer + instructions), `stdio.ts` (entry), `format.ts`, `tools/`
  utils/         small helpers
  test/          shared test helpers
```

Scripts: `npm run dev` (tsx watch, loads `.env`), `npm run typecheck`, `npm test` (node:test via tsx, `*.test.ts` next to the code), `npm run build:tracks` (regenerates track outlines), `npm run device:create -- "Name"` (prints a device key once; only its SHA-256 hash is stored), `npm run device:list`, `npm run mcp` (MCP server over stdio from source; `npm run mcp:start` runs the build), `npm run device:revoke -- <id or exact name>` (sets `revokedAt`; the hub re-checks connected devices each heartbeat and closes them with 4001), `npm run auth:hash-password` (prompts for the web app password without echo and prints `ADMIN_PASSWORD_HASH=…` for `.env`), `npm run build` (cleans `build/`, compiles with `tsconfig.build.json`, which leaves out tests, `src/test` and `src/scripts`, then tsc-alias rewrites `@/` to relative paths), `npm start`.
Local MongoDB runs in Docker: `docker compose up -d` (`compose.yaml`, `mongo:7`, bound to 127.0.0.1, `mongo-data` volume). `MONGODB_URI` is required; tests use `.env.test` (committed, no secrets). DB tests call `useTestDatabase(name)` from `src/test/db.ts`, which gives each test file its own `desk-hub-test-<name>` database (files run in parallel) and skips when Mongo is down.
Node 22+, TypeScript 6, ESM (`"type": "module"`, NodeNext). Express 5, Mongoose 9, the MCP SDK v2, cookie-parser and express-rate-limit are installed. Formatting comes from `.editorconfig` (2 spaces).

## Status

Steps 1–8 done. Step 6's `jarvis.*` and `alert.*` wait for Jarvis. Web API v1 is done (auth, display snapshot and config, markets and watchlist, tasks); next: Jarvis text chat.

API notes: `sendSuccess(res, data, { meta, status })` builds the success envelope; throw `ApiError(status, code, message, details?)` for errors (zod issues go in `details`). The error handler keeps Express's own 4xx errors (bad JSON 400, body too large 413) and turns anything else into a generic 500 `INTERNAL`, logging the full error. Express 5 forwards errors thrown in async handlers.

Auth notes: one user. `ADMIN_PASSWORD_HASH` (scrypt, `scrypt:<salt>:<hash>` base64url) lives in `.env`; `.env.test` holds the hash of `test-password-123`. Login creates a session: a random `dhs_` token in an httpOnly, SameSite=Lax `dh_session` cookie (Secure in production), with only its SHA-256 hash in the `sessions` collection, which expires after 30 days via a TTL index (`expiresAt` must be a `Date`). Routes: `POST /api/v1/auth/login`, `POST /logout` (idempotent), `GET /me`. Protect routers with `requireAuth`. Failed logins (401 only) are limited to 5 per 15 minutes, in memory. Before deploying behind a proxy, set `app.set('trust proxy', 1)` or the limiter sees one IP.

App deps: `createApp(deps: AppDeps)` is required; `index.ts` passes the aggregator, `now` and `onConfigChanged`. Route factories and controllers that need deps are `create*(deps)` factories. Tests use `fakeAppDeps(entries?, overrides?)` from `src/test/app.ts`.

Display notes (all behind `requireAuth`): `GET /api/v1/display/snapshot` returns `{ generatedAt, sections }` built with the device's `toSectionPayload`, so web and display can't drift (no `epoch`/`seq`). Config is one global document (`_id: 'display'`): `sections: [{ key, enabled }]`, order is array order, no brightness and no per-device config. `GET /config` returns a computed default (all enabled, `updatedAt: null`) without saving it; stored configs are normalized on read (removed keys dropped, new keys appended disabled). `PUT /config` validates with `DisplayConfigBody` (every key once, at least one enabled), saves, then calls `onConfigChanged`, which `index.ts` wires to `deviceHub.sendConfig`. The hub keeps the current config in memory, sends only changes the display can see as `config.changed`, and bumps `seq` for them so a resuming device can't skip one. Not handled yet: a stored config whose only enabled section was removed from the code normalizes to all disabled.

Markets notes: the `mkt` provider fetches stocks, the GSE indices and T-bills (zod-validated in `clients/treasury-bills.ts`) plus the saved watchlist, all in one `Promise.all`; any failure fails the whole run, so the cache keeps the last good data. Schedule (`providers/markets.schedule.ts`): always at 10:00, 13:00 and 18:00 UTC, Mon–Sat; failures back off 5 min doubling to 1 h, only inside that window; a 429 waits for `Retry-After` but not less than the next slot. `GET /api/v1/markets/stocks` returns `{ date, stale, stocks }` from the `mkt` cache (503 `MARKETS_UNAVAILABLE` before the first fetch); the web app's ticker picker uses it. Watchlist: one global document (`_id: 'watchlist'`), `tickers` in order, 0–5 (the Markets card's rows), trimmed and uppercased, no duplicates, empty by default (`updatedAt: null`, not saved). `PUT /api/v1/markets/watchlist` only checks *newly added* tickers against the current stock list (saved tickers that stop trading are kept and show as no data); adding before the first fetch is 503. `watchlist.service` returns a result union (`ok`, or `reason: 'unknown-tickers' | 'stocks-unavailable'`) instead of throwing HTTP errors. A successful save calls `onWatchlistChanged`, which `index.ts` wires to a fire-and-forget `aggregator.refresh('mkt')`, so the cache holds the watchlist next to the prices and the mapper stays pure. The `mkt` display mapper sends `{ date, gseCI, gseFSI, watchlist: [{ symbol, price, changePercent }], tbills: [{ tenor, rate, change, auctionDate }] }`: T-bill `rate` is the latest auction's `interestRate` and `change` is the difference from the previous auction. The design's Portfolio card is dropped; the GSE Financial Stock Index takes its place. Tests that need a section with no display mapper use `todo` or `dev`.

Task notes: tasks live in Desk Hub's own Mongo (`models/task.model.ts`, `services/task.service.ts`): `title`, `project` (free text), `source` (`web` | `jarvis`; Azure DevOps work items come later with `dev`), `dueDate` (`YYYY-MM-DD` or null), `priority` and `notes` (web only, never sent to the device), `doneAt`, `createdAt`. Bad or unknown ids are `not-found`, never a CastError. Marking a done task done again keeps its first `doneAt`; `done: false` reopens. Routes under `/api/v1/tasks` (all `requireAuth`): `GET /`, `POST /` (201, source always `web`), `GET|PATCH|DELETE /:id` (404 `TASK_NOT_FOUND`); bodies are `.strict()` zod, empty `project`/`notes` become null, `dueDate` must be a real date, `PATCH` may set `done`. Every successful change calls `onTasksChanged` → `refreshSection('todo')` in `index.ts`. The `todo` provider reads Mongo (`getTodoSection`) and otherwise runs only at the next midnight UTC, which drops yesterday's done tasks. `todo` has no display mapper: the section is already `{ openCount, tasks: [{ id, title, project, source, dueDate, done }] }`, open tasks first (due date soonest, so overdue on top; then undated; tie by creation), capped at 30, then today's done tasks; `openCount` counts every open task. The device compares `dueDate` with its own clock for TODAY and red overdue badges, and the list scrolls. A device `task.done` goes to `deps.onTaskDone` (wired in `index.ts` to `setTaskDone` + refresh); the hub replies to that device with `task.result { taskId, ok, reason? }` and, on `not-found` or `error`, resends the current `todo` section to it. Both replies carry the current `seq` without advancing it; the real change reaches every device as a normal `section` with the next `seq`. Jarvis should run inside the backend process so its tools can refresh sections and send `jarvis.confirm`; the stdio MCP server is a separate process, so give it read-only task tools only.

MCP notes: SDK v2 (`@modelcontextprotocol/server`, client in devDependencies for tests). Six read-only F1 tools; current-season tools read the aggregator's Mongo cache via `services/f1-read.service.ts` and fall back to a live fetch. `connectDb` logs to stderr so it is safe over stdio. Register with the absolute node path and `--env-file` (Claude Desktop's PATH may resolve an old node): `node --env-file=<repo>/.env <repo>/build/mcp/stdio.js`; rebuild after changes.
