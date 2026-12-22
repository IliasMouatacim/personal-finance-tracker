'use client';

import { useState } from 'react';
import { formatMoney } from '@shared/money';

const LINES = [
  { name: 'Salary', cents: 462000 },
  { name: 'Rent', cents: -145000 },
  { name: 'Groceries', cents: -38640 },
  { name: 'Transit pass', cents: -9600 },
  { name: 'Eating out', cents: -21480 },
  { name: 'Winter boots', cents: -12900 },
  { name: 'Streaming, three services', cents: -4397 },
  { name: 'Train home for the holidays', cents: -18650 },
];

/** The product's idea in one interaction: leave a line out and watch the month change. */
export function SampleSheet() {
  const [skipped, setSkipped] = useState<ReadonlySet<number>>(new Set());
  const left = LINES.reduce((sum, line, i) => (skipped.has(i) ? sum : sum + line.cents), 0);

  const toggle = (index: number) =>
    setSkipped((current) => {
      const next = new Set(current);
      if (!next.delete(index)) next.add(index);
      return next;
    });

  return (
    <section aria-labelledby="sample-title" className="grid grid-cols-[22px_1fr_22px] bg-sheet">
      <div aria-hidden className="sprockets border-r border-dashed border-line" />
      <div>
        <div className="px-4 pt-5 pb-4 sm:px-6">
          <h2 id="sample-title" className="text-lg">
            A sample December
          </h2>
          <p className="text-ink-soft">Select a line to see the month without it.</p>
        </div>
        <ul>
          {LINES.map((line, i) => (
            <li key={line.name} className="odd:bg-band">
              <button
                type="button"
                aria-pressed={skipped.has(i)}
                onClick={() => toggle(i)}
                className="group flex min-h-11 w-full items-center justify-between gap-4 px-4 text-left -outline-offset-2 aria-pressed:text-ink-soft aria-pressed:line-through sm:px-6"
              >
                <span className="group-hover:underline">{line.name}</span>
                <span className="tabular-nums">{formatMoney(line.cents)}</span>
              </button>
            </li>
          ))}
        </ul>
        <p
          aria-live="polite"
          className="flex flex-wrap items-baseline justify-between gap-x-4 px-4 pt-5 pb-6 sm:px-6"
        >
          <span className="font-semibold">Left at the end</span>
          <span className={`figure text-3xl sm:text-4xl ${left < 0 ? 'text-over' : ''}`}>
            {formatMoney(left)}
          </span>
        </p>
      </div>
      <div aria-hidden className="sprockets border-l border-dashed border-line" />
    </section>
  );
}
