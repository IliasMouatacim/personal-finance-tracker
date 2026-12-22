import Link from 'next/link';
import { formatMoney } from '@shared/money';
import type { Summary } from '@shared/types';

/** Where the money went, largest first. Each row opens the entries behind it. */
export function CategoryBars({ summary }: { summary: Summary }) {
  const rows = summary.spendingByCategory;
  if (rows.length === 0) {
    return <p className="text-ink-soft">Nothing spent this month.</p>;
  }
  const largest = rows[0].amountCents;
  return (
    <ul className="space-y-1">
      {rows.map(({ category, amountCents }) => (
        <li key={category}>
          <Link
            href={`/transactions?${new URLSearchParams({ month: summary.month, type: 'expense', category })}`}
            className="group -mx-2 block rounded-md px-2 py-1.5 hover:bg-band"
          >
            <span className="flex justify-between gap-4">
              <span className="group-hover:underline">{category}</span>
              <span className="tabular-nums">{formatMoney(amountCents)}</span>
            </span>
            <span
              aria-hidden
              className="mt-1.5 block h-2 rounded-r-sm bg-out"
              style={{ width: `${Math.max((amountCents / largest) * 100, 0.5)}%` }}
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}
