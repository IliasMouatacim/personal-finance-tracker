import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addMonths, formatMonth } from '@shared/dates';
import { IconButton } from './Button';

export function MonthPicker({
  month,
  onChange,
}: {
  month: string;
  onChange: (month: string) => void;
}) {
  return (
    <div className="-ml-3 flex items-center gap-1">
      <IconButton
        label="Previous month"
        disabled={month <= '1970-01'}
        onClick={() => onChange(addMonths(month, -1))}
      >
        <ChevronLeft aria-hidden className="size-5" />
      </IconButton>
      <h1 aria-live="polite" className="min-w-[9.5em] text-center text-2xl">
        {formatMonth(month)}
      </h1>
      <IconButton
        label="Next month"
        disabled={month >= '2099-12'}
        onClick={() => onChange(addMonths(month, 1))}
      >
        <ChevronRight aria-hidden className="size-5" />
      </IconButton>
    </div>
  );
}
