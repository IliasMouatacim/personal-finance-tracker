import { Router } from "express";
import {
  amountSchema,
  budgetInputSchema,
  budgetKeySchema,
  goalInputSchema,
  monthQuerySchema,
} from "../../../shared/schemas";
import type { AuthedResponse } from "../middleware/session";
import { parse } from "../middleware/validate";
import type { PlanService } from "../services/plans";

export function budgetRoutes(plans: PlanService) {
  const router = Router();

  router.get("/", async (req, res: AuthedResponse) => {
    const { month } = parse(monthQuerySchema, req.query);
    res.json(await plans.budgets(res.locals.userId, month));
  });

  router.put("/:month/:category", async (req, res: AuthedResponse) => {
    const { month, category } = parse(budgetKeySchema, req.params);
    const { limitCents } = parse(budgetInputSchema, req.body);
    await plans.setBudget(res.locals.userId, month, category, limitCents);
    res.status(204).end();
  });

  // Any category, so a budget saved under an older name can still be removed.
  router.delete("/:month/:category", async (req, res: AuthedResponse) => {
    const { month } = parse(monthQuerySchema, req.params);
    await plans.removeBudget(
      res.locals.userId,
      month,
      String(req.params.category),
    );
    res.status(204).end();
  });

  return router;
}

export function goalRoutes(plans: PlanService) {
  const router = Router();

  router.get("/", async (_req, res: AuthedResponse) => {
    res.json(await plans.goals(res.locals.userId));
  });

  router.post("/", async (req, res: AuthedResponse) => {
    const input = parse(goalInputSchema, req.body);
    res.status(201).json(await plans.createGoal(res.locals.userId, input));
  });

  router.post("/:id/contributions", async (req, res: AuthedResponse) => {
    const { amountCents } = parse(amountSchema, req.body);
    res.json(
      await plans.contribute(
        res.locals.userId,
        String(req.params.id),
        amountCents,
      ),
    );
  });

  router.delete("/:id", async (req, res: AuthedResponse) => {
    await plans.removeGoal(res.locals.userId, String(req.params.id));
    res.status(204).end();
  });

  return router;
}
