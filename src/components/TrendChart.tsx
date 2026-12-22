'use client';

import { useState } from 'react';
import { formatMonth } from '@shared/dates';
import { formatMoney, formatMoneyWhole } from '@shared/money';
import type { MonthTotals } from '@shared/types';
import { axisMax } from '@/lib/axis';

/** Money in and out for six months. Each month is a button that opens that month. */
export function TrendChart({
  trend,
  month,
  onSelect,
}: {
  trend: MonthTotals[];
  month: string;
  onSelect: (month: string) => void;
}) {
  const [active, setActive] = useState<string | null>(null);
  const max = axisMax(Math.max(...trend.flatMap((m) => [m.incomeCents, m.expenseCents])));
  const ticks = [4, 3, 2, 1, 0].map((n) => (max / 4) * n);

  return (
    <figure>
      <ul className="mb-4 flex gap-5 text-sm">
        <li className="flex items-center gap-2">
          <span aria-hidden className="size-3 rounded-xs bg-in" /> Money in
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden className="size-3 rounded-xs bg-out" /> Money out
        </li>
      </ul>
      <div className="grid grid-cols-[auto_1fr] gap-x-3">
        <div aria-hidden className="relative h-52 text-right text-sm text-ink-soft tabular-nums">
          {/* Reserves the width of the widest label. */}
          <span className="invisible">{formatMoneyWhole(max)}</span>
          {ticks.map((tick) => (
            <span
              key={tick}
              className="absolute right-0 translate-y-1/2 leading-none"
              style={{ bottom: `${(tick / max) * 100}%` }}
            >
              {formatMoneyWhole(tick)}
            </span>
          ))}
        </div>
        <div className="relative h-60">
          <div aria-hidden className="absolute inset-x-0 top-0 h-52">
            {ticks.map((tick) => (
              <div
                key={tick}
                className="absolute inset-x-0 border-t border-line"
                style={{ bottom: `${(tick / max) * 100}%` }}
              />
            ))}
          </div>
          <div className="relative flex h-full">
            {trend.map((m, i) => {
              return (
                <button
                  key={m.month}
                  type="button"
                  aria-current={m.month === month ? 'true' : undefined}
                  onClick={() => onSelect(m.month)}
                  onPointerEnter={() => setActive(m.month)}
                  onPointerLeave={() => setActive(null)}
                  onFocus={() => setActive(m.month)}
                  onBlur={() => setActive(null)}
                  className="group relative h-full flex-1 rounded-sm"
                >
                  <span className="absolute inset-x-0 top-0 flex h-52 items-end justify-center gap-0.5 group-hover:bg-ink/5">
                    <Bar cents={m.incomeCents} max={max} className="bg-in" />
                    <Bar cents={m.expenseCents} max={max} className="bg-out" />
                  </span>
                  <span className="absolute inset-x-0 bottom-0 text-sm text-ink-soft group-aria-[current]:font-bold group-aria-[current]:text-ink">
                    {formatMonth(m.month, 'short')}
                  </span>
                  <span className="sr-only">
                    {` ${m.month.slice(0, 4)}: ${formatMoney(m.incomeCents)} in, ${formatMoney(m.expenseCents)} out`}
                  </span>
                  {active === m.month && (
                    <span
                      aria-hidden
                      className={`pointer-events-none absolute bottom-full z-10 mb-1 rounded-md bg-ink px-3 py-2 text-left text-sm whitespace-nowrap text-sheet ${
                        i < trend.length / 2 ? 'left-0' : 'right-0'
                      }`}
                    >
                      <span className="block">{formatMonth(m.month)}</span>
                      <span className="block">
                        <strong>{formatMoney(m.incomeCents)}</strong> in
                      </span>
                      <span className="block">
                        <strong>{formatMoney(m.expenseCents)}</strong> out
                      </span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <details className="mt-4 text-sm">
        <summary className="w-fit text-ink-soft hover:text-ink">Show as a table</summary>
        <table className="mt-2 w-full text-right tabular-nums">
          <thead className="text-ink-soft">
            <tr>
              <th scope="col" className="py-1.5 text-left font-medium">
                Month
              </th>
              <th scope="col" className="font-medium">
                Money in
              </th>
              <th scope="col" className="font-medium">
                Money out
              </th>
            </tr>
          </thead>
          <tbody>
            {trend.map((m) => (
              <tr key={m.month} className="border-t border-line">
                <th scope="row" className="py-1.5 text-left font-normal">
                  {formatMonth(m.month)}
                </th>
                <td>{formatMoney(m.incomeCents)}</td>
                <td>{formatMoney(m.expenseCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

function Bar({ cents, max, className }: { cents: number; max: number; className: string }) {
  return (
    <span
      className={`w-[28%] max-w-6 rounded-t-sm ${className}`}
      // A small amount still shows as a sliver; zero shows nothing.
      style={{ height: `${(cents / max) * 100}%`, minHeight: cents > 0 ? 2 : 0 }}
    />
  );
}
