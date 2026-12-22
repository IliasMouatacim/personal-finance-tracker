import type { z } from "zod";
import { HttpError } from "../errors";

/** Parses untrusted input, or throws a 400 that names each bad field. */
export function parse<S extends z.ZodType>(
  schema: S,
  input: unknown,
): z.output<S> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;

  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = issue.path.join(".");
    if (key) fields[key] ??= issue.message;
  }
  const first =
    result.error.issues[0]?.message ?? "Check the highlighted fields.";
  throw new HttpError(400, "validation_failed", first, fields);
}
