import type {
  GoalInput,
  TransactionFilter,
  TransactionInput,
} from "@shared/schemas";
import type {
  ApiErrorBody,
  Budget,
  ErrorCode,
  Goal,
  Summary,
  Transaction,
  TransactionPage,
  User,
} from "@shared/types";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode | "network",
    message: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function send(
  method: string,
  path: string,
  body?: unknown,
): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(`/api/v1${path}`, {
      method,
      headers: {
        "X-Requested-With": "ledger",
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      0,
      "network",
      "Can’t reach the server. Check your connection and try again.",
    );
  }
  if (res.ok) return res;

  // A gateway in between may answer with HTML.
  const payload = (await res.json().catch(() => null)) as ApiErrorBody | null;
  if (payload?.error) {
    const { code, message, fields } = payload.error;
    throw new ApiError(res.status, code, message, fields);
  }
  throw new ApiError(
    res.status,
    "internal",
    "The server isn’t responding. Try again in a minute.",
  );
}

async function json<T>(
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  return (await send(method, path, body)).json() as Promise<T>;
}

function query(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") search.set(key, String(value));
  }
  return search.size > 0 ? `?${search}` : "";
}

export interface Credentials {
  email: string;
  password: string;
}

export const api = {
  register: (body: Credentials) => json<User>("POST", "/auth/register", body),
  login: (body: Credentials) => json<User>("POST", "/auth/login", body),
  logout: () => send("POST", "/auth/logout"),
  me: () => json<User>("GET", "/auth/me"),
  changePassword: (body: { currentPassword: string; newPassword: string }) =>
    send("POST", "/auth/password", body),
  deleteAccount: (body: { password: string }) =>
    send("DELETE", "/auth/account", body),

  transactions: (
    params: TransactionFilter & { page?: number; pageSize?: number },
  ) => json<TransactionPage>("GET", `/transactions${query(params)}`),
  createTransaction: (body: TransactionInput) =>
    json<Transaction>("POST", "/transactions", body),
  updateTransaction: (id: string, body: TransactionInput) =>
    json<Transaction>("PUT", `/transactions/${id}`, body),
  deleteTransaction: (id: string) => send("DELETE", `/transactions/${id}`),
  exportTransactions: async () =>
    (await send("GET", "/transactions/export")).blob(),

  summary: () => json<Summary>("GET", "/summary"),

  budgets: (month: string) =>
    json<Budget[]>("GET", `/budgets${query({ month })}`),
  setBudget: (month: string, category: string, limitCents: number) =>
    send("PUT", `/budgets/${month}/${encodeURIComponent(category)}`, {
      limitCents,
    }),
  removeBudget: (month: string, category: string) =>
    send("DELETE", `/budgets/${month}/${encodeURIComponent(category)}`),

  goals: () => json<Goal[]>("GET", "/goals"),
  createGoal: (body: GoalInput) => json<Goal>("POST", "/goals", body),
  contribute: (id: string, amountCents: number) =>
    json<Goal>("POST", `/goals/${id}/contributions`, { amountCents }),
  removeGoal: (id: string) => send("DELETE", `/goals/${id}`),
};
