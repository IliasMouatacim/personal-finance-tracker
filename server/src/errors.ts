import type { ErrorCode } from "../../shared/types";

/** An error whose message is written for the person using the app. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    readonly fields?: Record<string, string>,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export const notFound = (what: string) =>
  new HttpError(404, "not_found", `${what} not found.`);
