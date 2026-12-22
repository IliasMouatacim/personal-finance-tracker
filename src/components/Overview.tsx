'use client';

import Link from 'next/link';
import { useState } from 'react';
import { monthOf, todayLocal } from '@shared/dates';
import { formatMoney } from '@shared/money';
import type { Summary } from '@shared/types';
import { useSummary, useTransactions } from '@/lib/queries';
import { useClientValue } from '@/lib/useClientValue';
import { AddEntryButton } from './AddEntryButton';
import { CategoryBars } from './CategoryBars';
import { EntryTable } from './EntryTable';
import { Meter } from './Meter';
import { MonthPicker } from './MonthPicker';
import { LoadError, Loading } from './Notice';
import { TrendChart } from './TrendChart';

export function Overview() {
  // The server cannot know which month it is where the person lives.
  const today = useClientValue(todayLocal);
  return today ? <OverviewFor initialMonth={monthOf(today)} /> : <Loading what="your overview" />;
}

function OverviewFor({ initialMonth }: { initialMonth: string }) {
  const [month, setMonth] = useState(initialMonth);
  const summary = useSummary(month);
  const latest = useTransactions({ month, pageSize: 6 });

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <MonthPicker month={month} onChange={setMonth} />
        <AddEntryButton />
      </div>

      {summary.error ? (
        <LoadError error={summary.error} onRetry={() => summary.refetch()} />
      ) : !summary.data ? (
        <Loading what="your overview" />
      ) : (
        <div
          aria-busy={summary.isPlaceholderData}
          className="space-y-10 transition-opacity aria-busy:opacity-60"
        >
          <Headline summary={summary.data} />
          <div className="grid gap-x-14 gap-y-10 lg:grid-cols-[5fr_7fr]">
            <section>
              <h2 className="mb-4 text-lg">Spending by category</h2>
              <CategoryBars summary={summary.data} />
            </section>
            <section>
              <h2 className="mb-4 text-lg">Six months</h2>
              <TrendChart trend={summary.data.trend} month={month} onSelect={setMonth} />
            </section>
          </div>
        </div>
      )}

      <section>
        <div className="mb-3 flex items-baseline justify-between gap-4">
          <h2 className="text-lg">Latest entries</h2>
          {latest.data && latest.data.total > 0 && (
            <Link className="link" href={`/transactions?month=${month}`}>
              See all {latest.data.total}
            </Link>
          )}
        </div>
        {latest.error ? (
          <LoadError error={latest.error} onRetry={() => latest.refetch()} />
        ) : !latest.data ? (
          <Loading what="entries" />
        ) : latest.data.total === 0 ? (
          <p className="bg-sheet px-4 py-8 text-ink-soft">
            No entries this month. Add your pay or your last purchase to start the page.
          </p>
        ) : (
          <EntryTable entries={latest.data.items} caption="Latest entries this month" />
        )}
      </section>
    </div>
  );
}

function headlineCopy({ incomeCents, expenseCents }: Summary): [string, string] {
  const left = incomeCents - expenseCents;
  if (incomeCents === 0 && expenseCents === 0)
    return ['Nothing yet', 'No money in or out this month.'];
  if (incomeCents === 0) return [`${formatMoney(expenseCents)} spent`, 'No money in this month.'];
  const detail = `${formatMoney(incomeCents)} came in and ${formatMoney(expenseCents)} went out.`;
  return left >= 0
    ? [`${formatMoney(left)} left`, detail]
    : [`${formatMoney(-left)} overspent`, detail];
}

function Headline({ summary }: { summary: Summary }) {
  const { incomeCents, expenseCents, balanceCents } = summary;
  const [figure, detail] = headlineCopy(summary);
  const over = incomeCents > 0 && expenseCents > incomeCents;
  return (
    <section aria-label="This month" className="space-y-4">
      <p className={`figure text-4xl sm:text-6xl ${over ? 'text-over' : ''}`}>{figure}</p>
      <Meter
        used={expenseCents}
        total={incomeCents}
        tone={over ? 'over' : 'out'}
        label="Share of money in that has been spent"
      />
      <p className="flex flex-wrap justify-between gap-x-8 gap-y-1 text-ink-soft">
        <span>{detail}</span>
        <span>
          Balance of all entries:{' '}
          <strong className="font-semibold text-ink">{formatMoney(balanceCents)}</strong>
        </span>
      </p>
    </section>
  );
}
