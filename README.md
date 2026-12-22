# Ledger

A personal finance tracker built with Next.js, Express and MongoDB. The web app and its API are one Vercel deployment.

## Deploy on Vercel

1. Connect a MongoDB Atlas database, through Vercel's Marketplace/Storage integration or directly. Atlas must allow connections from Vercel.
2. Set `MONGODB_URI` for **Preview and Production**. It is the only required setting; `.env.example` lists the optional ones. Never put it in Git or chat.
3. Deploy, then open `/api/health`. It answers `{"status":"ok"}` only when MongoDB is reachable. If it doesn't, the reason is in the function's logs.

Production uses the database `finance-tracker`. **Previews use `finance-tracker-preview`**, so they never read or change real data.

### Upgrading from the version with JSON Web Tokens

- Back up the database first. The first request to each new deployment adds cents fields (`amountCents`, `limitCents`, `targetCents`, `savedCents`) next to the existing dollar fields. It deletes nothing.
- Everyone signs in again, with the same password. The 10-character minimum applies only to new passwords.
- `JWT_SECRET`, `API_SERVER_URL`, `NEXT_PUBLIC_API_URL` and `CORS_ORIGIN` are no longer used. The optional separate backend is gone; if one is still running, stop it.
- Rolling back is safe. Every amount is still written in dollars too, and changes the older version makes are picked up by the next new deployment. Redeploy to move forward again; promoting a past deployment does not repeat the upgrade.

## Planning your money

The dashboard now includes:

- A month selector for summary totals and transaction history, which is searched and paged on the server. Charts retain their explicitly labelled all-time and six-month views.
- Transaction editing from the pencil icon, with changes reflected in totals, charts, and budget spending.
- Category budgets saved per account and calendar month. Saving the same category/month updates the limit; progress shows remaining funds or overspending.
- Savings goals with recorded contributions and progress. These are planning records: contributions do not move money or create transactions. Removing a goal removes its progress record.

Budgets and goals are stored in MongoDB with account ownership checks, alongside transactions. Database indexes are created automatically when the backend connects.

## Develop locally

Use the Node.js version in `.nvmrc` (22.12 or newer):

```bash
npm ci
npm run dev
```

Without `MONGODB_URI`, this downloads MongoDB on the first run and starts a temporary one with a demo account, `demo@example.com` / `demo-password`. **Its data is lost when stopped.** To keep data, copy `.env.example` to `.env.local` and set `MONGODB_URI`.

## Verify

```bash
npm run format:check
npm run lint
npm run typecheck
npm test
npm run test:e2e
```

`npm test` runs the API against a real MongoDB. `npm run test:e2e` drives a production build in a real browser, at desktop and phone sizes, including WCAG AA checks; run `npx playwright install chromium` once first. CI runs all of this on every pull request.

## How it is put together

| Path | What it holds |
| --- | --- |
| `src/` | Pages and components. `src/pages/api/[...path].ts` hands every `/api` request to the server code. |
| `server/src/` | The Express API: routes, services and database access. |
| `shared/` | What both sides must agree on: input rules, response types, money and dates. |

- **Money is whole cents** in every calculation, so totals are exact.
- **Sessions** are random tokens in a cookie that scripts can't read. The database stores only their hash, so signing out or changing the password ends them at once.
- **Password guessing** is limited per account and per address. The counts are in MongoDB, so they hold across server instances.
- **Writes** need an `X-Requested-With` header, which other sites can't send.

## Known limits

- There is no password reset or email verification, because the app sends no email.
- Someone who keeps guessing at an account can keep its owner from signing in while they go on. Sessions that are already open keep working.
- Amounts are in US dollars.
