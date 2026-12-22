import { Router } from "express";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import {
  transactionFilterSchema,
  transactionInputSchema,
  transactionListSchema,
} from "../../../shared/schemas";
import type { AuthedResponse } from "../middleware/session";
import { parse } from "../middleware/validate";
import { toCsv } from "../services/csv";
import type { TransactionService } from "../services/transactions";

export function transactionRoutes(transactions: TransactionService) {
  const router = Router();

  router.get("/", async (req, res: AuthedResponse) => {
    const query = parse(transactionListSchema, req.query);
    res.json(await transactions.list(res.locals.userId, query));
  });

  router.get("/export", async (req, res: AuthedResponse) => {
    const filter = parse(transactionFilterSchema, req.query);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="transactions.csv"',
    );
    await pipeline(
      Readable.from(toCsv(transactions.stream(res.locals.userId, filter))),
      res,
    );
  });

  router.post("/", async (req, res: AuthedResponse) => {
    const input = parse(transactionInputSchema, req.body);
    res.status(201).json(await transactions.create(res.locals.userId, input));
  });

  router.put("/:id", async (req, res: AuthedResponse) => {
    const input = parse(transactionInputSchema, req.body);
    res.json(
      await transactions.update(
        res.locals.userId,
        String(req.params.id),
        input,
      ),
    );
  });

  router.delete("/:id", async (req, res: AuthedResponse) => {
    await transactions.remove(res.locals.userId, String(req.params.id));
    res.status(204).end();
  });

  return router;
}
