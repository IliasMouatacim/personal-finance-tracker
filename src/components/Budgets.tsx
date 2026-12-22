'use client';

import { useState } from 'react';
import { EXPENSE_CATEGORIES, type ExpenseCategory } from '@shared/categories';
import { formatMonth, monthOf, todayLocal } from '@shared/dates';
import { centsToDecimal, formatMoney, parseAmount } from '@shared/money';
import { ApiError } from '@/lib/api';
import { useBudgets, useSaveBudget, useSummary } from '@/lib/queries';
import { useClientValue } from '@/lib/useClientValue';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { TextField } from './Field';
import { Meter } from './Meter';
import { FormError, LoadError, Loading } from './Notice';
import { useToast } from './Toaster';

/** From this share of the limit on, the row warns before the budget is gone. */
const NEARLY_USED = 0.9;

export function Budgets() {
  const today = useClientValue(todayLocal);
  return today ? <BudgetList month={monthOf(today)} /> : <Loading what="your budgets" />;
}

function BudgetList({ month }: { month: string }) {
  const budgets = useBudgets();
  const summary = useSummary(month);
  const [editing, setEditing] = useState<ExpenseCategory | null>(null);
  const error = budgets.error ?? summary.error;

  const limitOf = (category: string) =>
    budgets.data?.find((b) => b.category === category)?.limitCents;
  const spentOn = (category: string) =>
    summary.data?.spendingByCategory.find((s) => s.category === category)?.amountCents ?? 0;

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl">Budgets</h1>
      <p className="mt-2 mb-6 text-ink-soft">
        A budget is a monthly limit for one category. It starts fresh on the 1st. This is{' '}
        {formatMonth(month)}.
      </p>
      {error ? (
        <LoadError
          error={error}
          onRetry={() => {
            void budgets.refetch();
            void summary.refetch();
          }}
        />
      ) : !budgets.data || !summary.data ? (
        <Loading what="your budgets" />
      ) : (
        <ul className="bg-sheet">
          {EXPENSE_CATEGORIES.map((category) => (
            <BudgetRow
              key={category}
              category={category}
              spent={spentOn(category)}
              limit={limitOf(category)}
              onEdit={() => setEditing(category)}
            />
          ))}
        </ul>
      )}
      {editing && (
        <BudgetDialog
          category={editing}
          limit={limitOf(editing)}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

function BudgetRow({
  category,
  spent,
  limit,
  onEdit,
}: {
  category: ExpenseCategory;
  spent: number;
  limit?: number;
  onEdit: () => void;
}) {
  const over = limit !== undefined && spent > limit;
  const nearly = limit !== undefined && !over && spent >= limit * NEARLY_USED;
  return (
    <li className="grid grid-cols-[1fr_auto] items-center gap-x-6 px-4 py-3 odd:bg-band sm:px-5">
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <h2 className="text-base">{category}</h2>
          <p className="tabular-nums">
            {formatMoney(spent)}
            {limit !== undefined && <span className="text-ink-soft"> of {formatMoney(limit)}</span>}
          </p>
        </div>
        {limit === undefined ? (
          <p className="mt-0.5 text-sm text-ink-soft">No limit set</p>
        ) : (
          <>
            <div className="my-2">
              <Meter
                used={spent}
                total={limit}
                tone={over ? 'over' : 'out'}
                label={`${category} budget used`}
              />
            </div>
            <p className={`text-sm ${over ? 'font-semibold text-over' : 'text-ink-soft'}`}>
              {over
                ? `${formatMoney(spent - limit)} over the limit`
                : `${nearly ? 'Nearly used: ' : ''}${formatMoney(limit - spent)} left`}
            </p>
          </>
        )}
      </div>
      <Button
        variant="secondary"
        onClick={onEdit}
        aria-label={`${limit === undefined ? 'Set' : 'Change'} limit for ${category}`}
      >
        {limit === undefined ? 'Set limit' : 'Change'}
      </Button>
    </li>
  );
}

function BudgetDialog({
  category,
  limit,
  onClose,
}: {
  category: ExpenseCategory;
  limit?: number;
  onClose: () => void;
}) {
  const toast = useToast();
  const save = useSaveBudget();
  const [invalid, setInvalid] = useState<string>();
  const fieldError = save.error instanceof ApiError ? save.error.fields.limitCents : undefined;

  const store = (limitCents: number | null) =>
    save.mutate(
      { category, limitCents },
      {
        onSuccess: () => {
          toast(limitCents === null ? 'Limit removed' : 'Limit saved');
          onClose();
        },
      },
    );

  return (
    <Dialog title={`${category} limit`} onClose={onClose}>
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          const cents = parseAmount(String(new FormData(event.currentTarget).get('limit')));
          setInvalid(cents ? undefined : 'Enter an amount above zero, like 250.');
          if (cents && !save.isPending) store(cents);
        }}
      >
        {save.error && !fieldError && <FormError>{save.error.message}</FormError>}
        <TextField
          label="Dollars per month"
          name="limit"
          inputMode="decimal"
          autoComplete="off"
          autoFocus
          required
          defaultValue={limit === undefined ? '' : centsToDecimal(limit)}
          error={invalid ?? fieldError}
        />
        <div className="flex flex-wrap justify-end gap-3">
          {limit !== undefined && (
            <Button
              variant="danger"
              className="mr-auto"
              disabled={save.isPending}
              onClick={() => store(null)}
            >
              Remove limit
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? 'Saving…' : 'Save limit'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
