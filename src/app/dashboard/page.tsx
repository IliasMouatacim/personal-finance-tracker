"use client";
import Starburst from "@/components/Starburst";
import { useEffect, useState } from "react";
import {
  Sparkles,
  ArrowLeftRight,
  ChartNoAxesCombined,
  Download,
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import PlanningPanel from "@/components/PlanningPanel";
import TransactionForm from "@/components/TransactionForm";
import TransactionList from "@/components/TransactionList";
import SpendingChart from "@/components/SpendingChart";
import type { TransactionType } from "@shared/categories";
import { formatMonth } from "@shared/dates";
import { formatMoney as money } from "@shared/money";
import { api } from "@/lib/api";
import { useSummary, useTransactions } from "@/lib/queries";

const PAGE_SIZE = 10;
const NO_ENTRIES = { months: [], spendingByCategory: [] };

/** The value once it has stopped changing, so typing sends one request, not one per key. */
function useSettled(value: string): string {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), 250);
    return () => clearTimeout(timer);
  }, [value]);
  return settled;
}

export default function DashboardPage() {
  const [exporting, setExporting] = useState(false);
  const [exportFailed, setExportFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<TransactionType | "all">("all");
  const [month, setMonth] = useState("all");
  const [page, setPage] = useState(1);
  const q = useSettled(query.trim());
  const summary = useSummary();
  const list = useTransactions({
    month: month === "all" ? undefined : month,
    type: filter === "all" ? undefined : filter,
    q: q || undefined,
    page,
    pageSize: PAGE_SIZE,
  });
  const { months, spendingByCategory } = summary.data ?? NO_ENTRIES;
  const visible = list.data?.items ?? [];
  const total = list.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  // Deleting the last entry on the last page leaves that page empty.
  if (list.data && !list.isPlaceholderData && page > pages) setPage(pages);

  const handleExport = async () => {
    setExporting(true);
    setExportFailed(false);
    try {
      const url = URL.createObjectURL(await api.exportTransactions());
      const a = document.createElement("a");
      a.href = url;
      a.download = "transactions.csv";
      a.click();
      // Some browsers read the address after click() returns.
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch {
      setExportFailed(true);
    } finally {
      setExporting(false);
    }
  };
  const period = months.filter((m) => month === "all" || m.month === month);
  const income = period.reduce((sum, m) => sum + m.incomeCents, 0);
  const expenses = period.reduce((sum, m) => sum + m.expenseCents, 0);
  const monthOptions = months.map((m) => m.month);
  if (month !== "all" && !monthOptions.includes(month))
    monthOptions.unshift(month);
  const retention =
    income > 0
      ? Math.max(
          0,
          Math.min(100, Math.round(((income - expenses) / income) * 100)),
        )
      : 0;
  const loading = summary.isPending || list.isPending;
  useEffect(() => {
    // Links from other pages point at sections that only exist once data is here.
    const section = window.location.hash.slice(1);
    if (!loading && section) document.getElementById(section)?.scrollIntoView();
  }, [loading]);
  if (loading)
    return (
      <main className="loading-screen" role="status">
        Gathering your financial picture…
      </main>
    );
  return (
    <AppShell
      eyebrow="YOUR MONEY, AT A GLANCE"
      title="A little more clarity."
      subtitle="Welcome back. Here’s where things stand."
      actions={
        <button
          className="button"
          onClick={handleExport}
          disabled={exporting || !months.length}
        >
          <Download size={15} />
          {exporting ? "Exporting…" : "Export CSV"}
        </button>
      }
    >
      {exportFailed && (
        <div className="notice" role="alert">
          Your export couldn’t be downloaded. Please try again.
        </div>
      )}
      {(summary.isError || list.isError) && (
        <div className="notice" role="alert">
          We couldn’t load your transactions. Check your connection and try
          again.{" "}
          <button
            className="underline"
            onClick={() => {
              void summary.refetch();
              void list.refetch();
            }}
          >
            Retry loading
          </button>
        </div>
      )}
      <section className="dashboard-welcome">
        <span className="welcome-star" aria-hidden="true">
          <Starburst />
        </span>
        <div>
          <h2>Your money. Your next chapter.</h2>
          <p>A little check-in goes a long way. Let’s make it count.</p>
        </div>
        <a href="#new-transaction">
          Make your next entry <ArrowUpRight size={16} />
        </a>
      </section>
      <div className="period-toolbar">
        <span>YOUR OVERVIEW</span>
        <label>
          Display period
          <select
            aria-label="Dashboard month"
            value={month}
            onChange={(e) => {
              setMonth(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">All time</option>
            {monthOptions.map((m) => (
              <option key={m} value={m}>
                {formatMonth(m)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <section className="stat-grid" aria-label="Financial summary">
        {[
          {
            title: month === "all" ? "Total balance" : "Period net",
            value: income - expenses,
            icon: Wallet,
            caption:
              month === "all" ? "Income minus expenses" : "Selected month",
          },
          {
            title: "Money in",
            value: income,
            icon: ArrowDownLeft,
            caption:
              month === "all" ? "All-time income" : "Selected month income",
          },
          {
            title: "Money out",
            value: expenses,
            icon: ArrowUpRight,
            caption:
              month === "all" ? "All-time expenses" : "Selected month expenses",
          },
        ].map(({ title, value, icon: Icon, caption }) => (
          <article className="panel stat-card" key={title}>
            <div className="stat-label">
              {title}
              <Icon size={17} />
            </div>
            <div className="stat-value">{money(value)}</div>
            <div className="stat-caption">{caption}</div>
          </article>
        ))}
      </section>
      <div className="dashboard-grid">
        <div>
          <section id="transactions" className="panel section-panel">
            <div className="panel-heading">
              <div>
                <h2>Your transactions</h2>
                <p>The little details behind the bigger picture.</p>
              </div>
              <span className="preview-badge">
                {total} {total === 1 ? "record" : "records"}
              </span>
            </div>
            <div className="history-toolbar">
              <input
                type="search"
                aria-label="Search transactions"
                placeholder="Search description or category…"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
              />
              <select
                aria-label="Filter transactions by type"
                value={filter}
                onChange={(e) => {
                  setFilter(e.target.value as TransactionType | "all");
                  setPage(1);
                }}
              >
                <option value="all">All transactions</option>
                <option value="income">Income</option>
                <option value="expense">Expenses</option>
              </select>
            </div>
            <TransactionList transactions={visible} />
            {pages > 1 && (
              <nav className="pager" aria-label="Transaction pages">
                <button
                  className="button"
                  disabled={page <= 1}
                  onClick={() => setPage(page - 1)}
                >
                  Newer
                </button>
                <span role="status">
                  Page {page} of {pages}
                </span>
                <button
                  className="button"
                  disabled={page >= pages}
                  onClick={() => setPage(page + 1)}
                >
                  Older
                </button>
              </nav>
            )}
          </section>
          <section id="insights" className="panel section-panel">
            <div className="panel-heading">
              <div>
                <h2>Find your flow</h2>
                <p>Understand where your money goes.</p>
              </div>
              <ChartNoAxesCombined size={19} />
            </div>
            <SpendingChart summary={{ months, spendingByCategory }} />
          </section>
        </div>
        <aside>
          <section id="new-transaction" className="panel section-panel">
            <div className="panel-heading">
              <div>
                <h2>Make a note of it.</h2>
                <p>Add an income or expense to your ledger.</p>
              </div>
              <span className="round-icon">
                <ArrowLeftRight size={17} />
              </span>
            </div>
            <TransactionForm />
            <p className="form-hint">
              Small entries add up to a clearer picture. Keep it simple, keep it
              consistent.
            </p>
          </section>
          <section className="retention-card" aria-label="Income retained">
            <div className="retention-top">
              <span>THE BIGGER PICTURE</span>
              <Sparkles size={18} />
            </div>
            <div className="retention-visual">
              <div
                className="retention-ring"
                style={{
                  background: `conic-gradient(#deff7a ${retention}%, #47434e 0)`,
                }}
              >
                <span>{income > 0 ? `${retention}%` : "—"}</span>
              </div>
              <div>
                <h3>A little breathing room.</h3>
                <p>
                  {income > 0
                    ? `You’ve kept ${retention}% of your recorded income after expenses for this period.`
                    : "Your first income entry starts the picture. Add one to see your progress."}
                </p>
              </div>
            </div>
            <p className="retention-foot">
              {income > 0 ? (
                <>
                  {month === "all"
                    ? "All-time net balance:"
                    : "Period net balance:"}{" "}
                  <b>{money(income - expenses)}</b>
                </>
              ) : (
                "Small steps. A clearer picture. Your pace."
              )}
            </p>
          </section>
        </aside>
      </div>

      <PlanningPanel />
    </AppShell>
  );
}
