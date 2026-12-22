# Operations

## Deploy

**API on Render.** `render.yaml` describes the service. Set `MONGODB_URI` in the dashboard. The
server refuses to start without it. The other settings are in `server/.env.example`. TypeScript and
two type packages are regular dependencies so that the API also builds on hosts that skip
development ones.

**Web app on Vercel.** Import the repository and set `API_URL` to the API's address, such as
`https://finance-tracker-api.onrender.com`. It is read at build time, so redeploy after changing it.

## Upgrading from 0.1

Deploy the API and the web app together: each needs the other's new version.

1. **Back up the database.** On its first start the new API adds an `amountCents` field to every
   entry and lowercases account emails. It deletes nothing and is safe to run again.
2. On Render, make sure `MONGODB_URI` is set: 0.1 silently used a temporary database without it.
   Remove `JWT_SECRET` and `CORS_ORIGIN`, which are no longer used.
3. On Vercel, `NEXT_PUBLIC_API_URL` still works. `API_URL` is the new name.
4. Everyone has to sign in again. Existing passwords keep working; the 10-character minimum applies
   only to new ones.

Going back to 0.1 is possible, but entries created with the new version have no `amount` field and
0.1 cannot show them.

## Security

| Risk                           | What handles it                                                                                                               |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| Stolen session                 | `HttpOnly`, `Secure`, `__Host-` cookie; only a hash is stored; expires after 7 days; revocable                                |
| Password guessing              | bcrypt; 10 failed tries per account and 100 per address in 15 minutes                                                         |
| Finding out who has an account | Sign-in gives one answer, in equal time, for a wrong email and a wrong password. Registration does say when an email is taken |
| Injection                      | Every input is checked against a schema; search text is escaped                                                               |
| Cross-site requests            | `SameSite=Lax`, a required custom header, and no CORS approval for anyone                                                     |
| Cross-site scripting           | React escaping and a content security policy with a nonce for each request                                                    |
| Formulas in exported CSV       | Text that a spreadsheet would run gets a leading apostrophe                                                                   |

### Client addresses

Per-address limits need the visitor's real address. `TRUST_PROXY` is the number of proxies whose
`X-Forwarded-For` entry the API believes. With the default of 1 behind both Vercel and Render, the
API may see Vercel's address instead of the visitor's, and visitors would share the per-address
limits. The per-account limit is not affected.

Setting it too high is worse: anyone could then invent an address. Raise it only after confirming
the length of the forwarded chain on your deployment.

### Known limits

- Rate-limit counters are kept in memory. Before running more than one API instance, give
  `express-rate-limit` a shared store.
- There is no password reset or email verification, because there is no email service.
- Amounts are in US dollars only.

## Logs

One JSON line per request, with its id, status and duration. Request bodies, cookies and query
strings are not logged. To follow up a report, search for the `requestId` from the error.
