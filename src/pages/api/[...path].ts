import type { NextApiRequest, NextApiResponse } from "next";
import type { ApiErrorBody } from "@shared/types";
import { getApp } from "../../../server/src/runtime";

/** Express reads the body itself and always ends the response. */
export const config = { api: { bodyParser: false, externalResolver: true } };

/** Hands every /api request to the Express app in server/. */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  let app;
  try {
    app = await getApp();
  } catch (err) {
    console.error("The API could not start.", err);
    const body: ApiErrorBody = {
      error: {
        code: "internal",
        message: "The service is unavailable. Try again in a minute.",
      },
    };
    res.status(503).setHeader("Cache-Control", "no-store").json(body);
    return;
  }

  // Next.js puts its own helpers directly on these objects, where they would hide Express's.
  for (const key of ["query", "body", "cookies"])
    Reflect.deleteProperty(req, key);
  for (const key of ["status", "send", "json", "redirect"])
    Reflect.deleteProperty(res, key);

  // Next.js, the logger and a streamed CSV each listen for the end of the response, which
  // together passes Node's default warning level of 10.
  res.setMaxListeners(20);

  // Serverless hosts may suspend the process once this resolves, so wait for the response to end.
  await new Promise<void>((resolve) => {
    res.once("close", resolve);
    app(req, res);
  });
}
