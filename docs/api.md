# API

Base path `/api/v1`. JSON in and out. The exact input rules are in
[`shared/schemas.ts`](../shared/schemas.ts) and the response shapes in
[`shared/types.ts`](../shared/types.ts).

## Conventions

- Signing in sets an `HttpOnly` session cookie. Every endpoint except register, login and logout
  needs it.
- `POST`, `PUT` and `DELETE` must send an `X-Requested-With` header, with any value. Without it they
  answer 403.
- Amounts are whole cents. Days are `YYYY-MM-DD` and months are `YYYY-MM`.
- Another person's entry answers 404, the same as one that doesn't exist.

Errors share one shape:

```json
{
  "error": {
    "code": "validation_failed",
    "message": "Enter an amount above zero.",
    "fields": { "amountCents": "Enter an amount above zero." },
    "requestId": "0b7c…"
  }
}
```

`requestId` also comes back as the `X-Request-Id` header and is in the server's logs.

| Status | Codes                                                 |
| ------ | ----------------------------------------------------- |
| 400    | `validation_failed`                                   |
| 401    | `unauthenticated` (no session), `invalid_credentials` |
| 403    | `forbidden`                                           |
| 404    | `not_found`                                           |
| 409    | `email_taken`                                         |
| 413    | `payload_too_large`                                   |
| 429    | `rate_limited`                                        |
| 500    | `internal`                                            |

## Endpoints

| Method and path             | Input                                                       | Answer            |
| --------------------------- | ----------------------------------------------------------- | ----------------- |
| `POST /auth/register`       | `email`, `password`                                         | 201 `User`        |
| `POST /auth/login`          | `email`, `password`                                         | `User`            |
| `POST /auth/logout`         |                                                             | 204               |
| `GET /auth/me`              |                                                             | `User`            |
| `POST /auth/password`       | `currentPassword`, `newPassword`                            | 204               |
| `DELETE /auth/account`      | `password`                                                  | 204               |
| `GET /transactions`         | query: `month`, `type`, `category`, `q`, `page`, `pageSize` | `TransactionPage` |
| `POST /transactions`        | `description`, `amountCents`, `type`, `category`, `date`    | 201 `Transaction` |
| `PUT /transactions/:id`     | the same, all of them                                       | `Transaction`     |
| `DELETE /transactions/:id`  |                                                             | 204               |
| `GET /transactions/export`  | query: `month`, `type`, `category`, `q`                     | CSV file          |
| `GET /summary`              | query: `month` (required)                                   | `Summary`         |
| `GET /budgets`              |                                                             | `Budget[]`        |
| `PUT /budgets/:category`    | `limitCents`                                                | `Budget`          |
| `DELETE /budgets/:category` |                                                             | 204               |

Outside `/v1`: `GET /api/health` says the process is up, and `GET /api/ready` says the database
answers too (503 if not).
