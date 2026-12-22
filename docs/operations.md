# Operations

## Deploy

The web app and the API are one Vercel project. The only setting it needs is `MONGODB_URI`, which the
MongoDB Atlas integration adds by itself. The rest are listed in `.env.example`.

The API connects on the first request after a deployment. If it can't, requests answer 503, the
reason is in the function's logs, and the next request tries again. `GET /api/ready` is the check to
point a monitor at.

**Previews use their own database**, `finance-tracker-preview`, on the same cluster. They never read
or change production data.

## Upgrading from 0.1

1. **Back up the database.** On its first request the new version adds an `amountCents` field to every
   entry and lowercases account emails. It deletes nothing and does this once.
2. If the 0.1 API still runs somewhere, such as Render, stop it first. Entries it saves after the
   upgrade would lack `amountCents`.
3. If that API used another database than the one in Vercel's `MONGODB_URI`, move the data or change
   the setting. Accounts and entries live only in the database.
4. Remove `JWT_SECRET`, `CORS_ORIGIN` and `NEXT_PUBLIC_API_URL`, which are no longer used.
5. Everyone has to sign in again. Existing passwords keep working; the 10-character minimum applies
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

Per-address limits need the visitor's real address, which arrives in `X-Forwarded-For`. `TRUST_PROXY`
says how many proxies in front of the app may be believed. The default of 1 fits Vercel. With another
proxy in front of Vercel, raise it by one; set too high, anyone could invent an address.

### Known limits

- The limits on sign-in, registration and password checks are shared by all instances. The general
  limit of 300 requests a minute per person is counted by each instance.
- Someone who keeps guessing at an account can keep its owner from signing in for as long as they go
  on. Sessions that are already open keep working.
- There is no password reset or email verification, because there is no email service.
- Amounts are in US dollars only.

## Logs

One JSON line per request, with its id, status and duration. Request bodies, cookies and query
strings are not logged. To follow up a report, search for the `requestId` from the error.
