# Finance Tracker

Record what comes in and what goes out, set monthly budgets, and see where each month went.

- **Overview** of any month: what's left, spending by category, and a six-month comparison
- **Entries** you can add, edit, delete, filter, search and download as CSV
- **Budgets** per category, with a warning before and after the limit
- **Account** controls: change the password, sign out other devices, delete everything

## Run it

You need Node.js 22.12 or newer.

```bash
npm install
```

```bash
npm run dev
```

Open <http://localhost:3000> and sign in as `demo@example.com` with the password `demo-password`.

No database is needed: the first run downloads MongoDB and starts a temporary one. **Its contents
are lost when you stop the command.** To keep data, copy `.env.example` to `.env.local` and set
`MONGODB_URI`.

## How it fits together

```
browser ── Next.js on Vercel ── /api/* ──> Express, in the same deployment ── MongoDB Atlas
```

| Path      | What it holds                                                                   |
| --------- | ------------------------------------------------------------------------------- |
| `src/`    | The web app: Next.js, React, Tailwind CSS, TanStack Query                       |
| `server/` | The API: `routes` parse requests, `services` hold the rules and talk to MongoDB |
| `shared/` | Used by both: request schemas, response types, money, dates and categories      |
| `e2e/`    | Browser tests                                                                   |

Decisions worth knowing before you change something:

- **Money is a whole number of cents** everywhere. Only `shared/money.ts` turns it into dollars.
- **An entry has a calendar day, not a time.** Days travel as `YYYY-MM-DD`, so time zones can't
  move an entry into another month.
- **The web app and the API are one deployment.** `src/pages/api/[...path].ts` hands every `/api`
  request to the Express app, so the session cookie is first-party and there is no CORS to configure.
- **Sessions live in the database.** Signing out or changing the password ends them immediately.

See [docs/api.md](docs/api.md) for the endpoints and [docs/operations.md](docs/operations.md) for
deployment, security and upgrading from 0.1.

## Check your changes

| Command                 | What it does                                                      |
| ----------------------- | ----------------------------------------------------------------- |
| `npm run lint`          | ESLint, with no warnings allowed                                  |
| `npm run typecheck`     | TypeScript for the web app, the API and the tests                 |
| `npm run format`        | Prettier                                                          |
| `npm test`              | API and unit tests against a real MongoDB                         |
| `npm run test:coverage` | The same, with coverage thresholds                                |
| `npm run test:e2e`      | Builds the app and tests it in Chromium, including WCAG AA checks |

The browser tests need `npx playwright install chromium` once. CI runs everything on each pull
request.
