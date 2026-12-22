"use client";
import { useState } from "react";
import { Target, Flag, Trash2, Plus, ArrowUpRight } from "lucide-react";
import { EXPENSE_CATEGORIES } from "@shared/categories";
import { monthOf, todayLocal } from "@shared/dates";
import { formatMoney as money, parseAmount } from "@shared/money";
import type { Goal } from "@shared/types";
import { api } from "@/lib/api";
import { useBudgets, useGoals, usePlanChange } from "@/lib/queries";

/** Throws the message to show, which the form around it displays. */
function cents(input: string): number {
  const amount = parseAmount(input);
  if (!amount) throw new Error("Enter a positive amount, like 250.00.");
  return amount;
}
export default function PlanningPanel() {
  const [month, setMonth] = useState(() => monthOf(todayLocal()));
  const [category, setCategory] = useState("Food");
  const [limit, setLimit] = useState("");
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const budgetList = useBudgets(month);
  const goalList = useGoals();
  const change = usePlanChange();
  const budgets = budgetList.data ?? [];
  const goals = goalList.data ?? [];
  const loading = goalList.isPending;
  const failed = budgetList.isError || goalList.isError;
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState("");
  async function act(key: string, work: () => Promise<unknown>, done: string) {
    setBusy(key);
    setError("");
    setMessage("");
    try {
      await change.mutateAsync(work);
      setMessage(done);
      return true;
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Your change couldn’t be saved.",
      );
      return false;
    } finally {
      setBusy("");
    }
  }
  async function saveBudget(e: React.FormEvent) {
    e.preventDefault();
    const saved = await act(
      "budget",
      async () => api.setBudget(month, category, cents(limit)),
      "Monthly budget saved.",
    );
    if (saved) setLimit("");
  }
  async function createGoal(e: React.FormEvent) {
    e.preventDefault();
    const created = await act(
      "goal",
      async () => api.createGoal({ name, targetCents: cents(target) }),
      "Your new goal is ready.",
    );
    if (created) {
      setName("");
      setTarget("");
    }
  }
  async function remove(id: string, work: () => Promise<unknown>) {
    if (await act(id, work, "Plan removed.")) setConfirm("");
  }
  function removeButton(
    id: string,
    label: string,
    work: () => Promise<unknown>,
  ) {
    return confirm === id ? (
      <span className="plan-confirm">
        <button disabled={!!busy} onClick={() => remove(id, work)}>
          Confirm remove
        </button>
        <button onClick={() => setConfirm("")}>Cancel</button>
      </span>
    ) : (
      <button
        className="delete-button"
        onClick={() => setConfirm(id)}
        aria-label={`Remove ${label}`}
      >
        <Trash2 size={14} />
      </button>
    );
  }
  return (
    <section id="planning" className="planning-section">
      <div className="planning-intro">
        <div>
          <span className="eyebrow">MAKE SPACE FOR WHAT’S NEXT</span>
          <h2>Little plans. Big possibilities.</h2>
        </div>
        <span>Saved with your account.</span>
      </div>
      {error && (
        <div className="notice" role="alert">
          {error}
        </div>
      )}
      {failed && (
        <div className="notice" role="alert">
          Your plans couldn’t be loaded.{" "}
          <button
            className="underline"
            onClick={() => {
              if (budgetList.isError) void budgetList.refetch();
              if (goalList.isError) void goalList.refetch();
            }}
          >
            Retry plans
          </button>
        </div>
      )}
      <p className="sr-only" role="status">
        {message}
      </p>
      {loading ? (
        <div className="panel section-panel" role="status">
          Loading your plans…
        </div>
      ) : (
        <div className="planning-grid">
          <article className="panel section-panel">
            <div className="panel-heading">
              <div>
                <h2>Give your spending a little structure.</h2>
                <p>Set a monthly limit for each expense category.</p>
              </div>
              <span className="round-icon">
                <Target size={19} />
              </span>
            </div>
            <label className="plan-month">
              Budget month
              <input
                type="month"
                aria-label="Budget month"
                required
                value={month}
                onChange={(e) => setMonth(e.target.value)}
              />
            </label>
            <div className="budget-list">
              {budgets.map((b) => {
                const used = b.spentCents;
                const limitCents = b.limitCents;
                const key = `${b.month}/${b.category}`;
                const percent = Math.min(100, (used / limitCents) * 100);
                return (
                  <div className="budget-item" key={key}>
                    <div className="plan-row">
                      <strong>{b.category}</strong>
                      {removeButton(key, `${b.category} budget`, () =>
                        api.removeBudget(b.month, b.category),
                      )}
                    </div>
                    <div className="plan-row">
                      <span>{money(used)} spent</span>
                      <span>of {money(limitCents)}</span>
                    </div>
                    <progress
                      className={used > limitCents ? "progress-over" : ""}
                      max="100"
                      value={percent}
                      aria-label={`${b.category} budget used`}
                    />
                    <small className={used > limitCents ? "over-budget" : ""}>
                      {used > limitCents
                        ? `${money(used - limitCents)} over budget`
                        : `${money(limitCents - used)} left to spend`}
                    </small>
                  </div>
                );
              })}
              {!budgets.length &&
                !budgetList.isLoading &&
                !budgetList.isError && (
                  <div className="plan-empty">
                    <Target size={24} />
                    <p>
                      A little intention goes a long way.
                      <br />
                      Set your first budget for this month.
                    </p>
                  </div>
                )}
            </div>
            <form className="plan-form" onSubmit={saveBudget}>
              <label>
                Category
                <select
                  aria-label="Budget category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label>
                Monthly limit ($)
                <input
                  aria-label="Budget limit"
                  type="number"
                  min="0.01"
                  max="100000000"
                  step="0.01"
                  required
                  value={limit}
                  onChange={(e) => setLimit(e.target.value)}
                  placeholder="250.00"
                />
              </label>
              <button className="button primary" disabled={!!busy || !month}>
                <Plus size={15} />
                {busy === "budget" ? "Saving…" : "Save budget"}
              </button>
            </form>
            <p className="form-hint">
              Saving the same category and month updates its limit.
            </p>
          </article>
          <article className="panel section-panel">
            <div className="panel-heading">
              <div>
                <h2>Something worth saving for.</h2>
                <p>Give your next chapter a name and a number.</p>
              </div>
              <span className="round-icon">
                <Flag size={19} />
              </span>
            </div>
            <div className="goals-list">
              {goals.map((g) => (
                <div className="goal-item" key={g.id}>
                  <div className="plan-row">
                    <strong>{g.name}</strong>
                    {removeButton(g.id, `${g.name} goal`, () =>
                      api.removeGoal(g.id),
                    )}
                  </div>
                  <div className="goal-amount">
                    <b>{money(g.savedCents)}</b>
                    <span> / {money(g.targetCents)}</span>
                  </div>
                  <progress
                    max="100"
                    value={Math.min(100, (g.savedCents / g.targetCents) * 100)}
                    aria-label={`${g.name} savings progress`}
                  />
                  <small>
                    {g.savedCents >= g.targetCents
                      ? "Goal reached. Look at you go!"
                      : `${money(g.targetCents - g.savedCents)} to go`}
                  </small>
                  <Contribution
                    goal={g}
                    disabled={!!busy}
                    onSave={(amount) =>
                      act(
                        g.id,
                        async () => api.contribute(g.id, cents(amount)),
                        "Savings progress updated.",
                      )
                    }
                  />
                </div>
              ))}
              {!goals.length && !goalList.isError && (
                <div className="plan-empty">
                  <Flag size={24} />
                  <p>
                    The trip. The safety net. The big idea.
                    <br />
                    What are you working toward?
                  </p>
                </div>
              )}
            </div>
            <form className="plan-form goal-form" onSubmit={createGoal}>
              <label>
                Goal name
                <input
                  aria-label="Goal name"
                  maxLength={80}
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="That dream trip"
                />
              </label>
              <label>
                Target ($)
                <input
                  aria-label="Goal target"
                  type="number"
                  min="0.01"
                  max="100000000"
                  step="0.01"
                  required
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                  placeholder="1500.00"
                />
              </label>
              <button className="button primary" disabled={!!busy}>
                <Plus size={15} />
                {busy === "goal" ? "Saving…" : "Create goal"}
              </button>
            </form>
            <p className="form-hint">
              Goals track savings you record. Contributions don’t move money or
              change your transaction balance.
            </p>
          </article>
        </div>
      )}
    </section>
  );
}
function Contribution({
  goal,
  disabled,
  onSave,
}: {
  goal: Goal;
  disabled: boolean;
  onSave: (amount: string) => Promise<boolean>;
}) {
  const [amount, setAmount] = useState("");
  return (
    <form
      className="contribution-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await onSave(amount)) setAmount("");
      }}
    >
      <input
        aria-label={`Contribution to ${goal.name}`}
        type="number"
        required
        min="0.01"
        max="100000000"
        step="0.01"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        placeholder="Amount set aside ($)"
      />
      <button className="button" disabled={disabled}>
        Add savings <ArrowUpRight size={13} />
      </button>
    </form>
  );
}
