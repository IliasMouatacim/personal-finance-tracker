import { Router } from 'express';
import { budgetCategorySchema, budgetInputSchema } from '../../../shared/schemas';
import type { AuthedResponse } from '../middleware/session';
import { parse } from '../middleware/validate';
import type { BudgetService } from '../services/budgets';

export function budgetRoutes(budgets: BudgetService) {
  const router = Router();

  router.get('/', async (_req, res: AuthedResponse) => {
    res.json(await budgets.list(res.locals.userId));
  });

  router.put('/:category', async (req, res: AuthedResponse) => {
    const category = parse(budgetCategorySchema, req.params.category);
    const { limitCents } = parse(budgetInputSchema, req.body);
    res.json(await budgets.set(res.locals.userId, category, limitCents));
  });

  router.delete('/:category', async (req, res: AuthedResponse) => {
    const category = parse(budgetCategorySchema, req.params.category);
    await budgets.remove(res.locals.userId, category);
    res.status(204).end();
  });

  return router;
}
