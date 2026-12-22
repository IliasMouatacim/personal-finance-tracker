import type { NextFunction, Request, Response } from "express";
import type { ApiErrorBody } from "../../../shared/types";
import { HttpError } from "../errors";

/** Express and its body parser mark bad requests (broken JSON, broken URLs) with a 4xx status. */
function fromExpress(err: unknown): HttpError | null {
  if (typeof err !== "object" || err === null || !("status" in err))
    return null;
  if (err.status === 413) {
    return new HttpError(
      413,
      "payload_too_large",
      "That request is too large.",
    );
  }
  if (typeof err.status === "number" && err.status >= 400 && err.status < 500) {
    return new HttpError(
      400,
      "validation_failed",
      "That request is malformed.",
    );
  }
  return null;
}

/** Express identifies error handlers by their four parameters. */
export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  next: NextFunction,
) {
  // Part of the response (a CSV, say) is already out: cut the connection so it reads as failed.
  if (res.headersSent) {
    next(err);
    return;
  }

  const known = err instanceof HttpError ? err : fromExpress(err);
  if (!known) req.log.error({ err }, "unhandled error");

  const e =
    known ??
    new HttpError(
      500,
      "internal",
      "Something went wrong on our side. Try again.",
    );
  const body: ApiErrorBody = {
    error: {
      code: e.code,
      message: e.message,
      fields: e.fields,
      requestId: String(req.id),
    },
  };
  res.status(e.status).json(body);
}
