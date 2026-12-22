'use client';

import { useMutation } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import {
  categoriesFor,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  TRANSACTION_TYPES,
  type TransactionType,
} from '@shared/categories';
import { addMonths, formatMonth, monthOf, todayLocal } from '@shared/dates';
import type { TransactionFilter } from '@shared/schemas';
import { downloadTransactions } from '@/lib/download';
import { useTransactions } from '@/lib/queries';
import { useClientValue } from '@/lib/useClientValue';
import { AddEntryButton } from './AddEntryButton';
import { Button } from './Button';
import { EntryTable } from './EntryTable';
import { SelectField, TextField } from './Field';
import { LoadError, Loading } from './Notice';
import { useToast } from './Toaster';

const PAGE_SIZE = 25;
const MONTHS_OFFERED = 36;
const ALL_CATEGORIES = [...new Set<string>([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES])];

type FilterKey = keyof TransactionFilter;

/**
 * Filters live in the address, so a filtered view can be bookmarked and is still
 * there on the way back. Next.js keeps useSearchParams in step with
 * history.replaceState, without asking the server to render the page again.
 */
function useFilters() {
  const params = useSearchParams();
  const get = (key: string) => params?.get(key) || undefined;

  const filter: TransactionFilter = {
    month: /^\d{4}-\d{2}$/.test(get('month') ?? '') ? get('month') : undefined,
    type: TRANSACTION_TYPES.find((type) => type === get('type')),
    category: get('category'),
    q: get('q'),
  };
  const page = Math.max(1, Math.floor(Number(get('page'))) || 1);

  return { filter, page };
}

/** Reads the current address rather than a render's copy, so quick changes never undo each other. */
function updateAddress(change: (params: URLSearchParams) => void) {
  const params = new URLSearchParams(window.location.search);
  change(params);
  window.history.replaceState(null, '', params.size > 0 ? `?${params}` : window.location.pathname);
}

function setFilter(key: FilterKey, value: string) {
  updateAddress((params) => {
    params.delete('page');
    if (value) params.set(key, value);
    else params.delete(key);

    const category = params.get('category');
    if (key === 'type' && value && category) {
      if (!categoriesFor(value as TransactionType).includes(category)) params.delete('category');
    }
  });
}

function setPage(page: number) {
  updateAddress((params) => {
    if (page > 1) params.set('page', String(page));
    else params.delete('page');
  });
}

function clearFilters() {
  updateAddress((params) => {
    for (const key of [...params.keys()]) params.delete(key);
  });
}

export function Entries() {
  const toast = useToast();
  const { filter, page } = useFilters();
  const list = useTransactions({ ...filter, page, pageSize: PAGE_SIZE });
  const exportCsv = useMutation({
    mutationFn: () => downloadTransactions(filter),
    onError: (error) => toast(error.message),
  });

  const filtered = Object.values(filter).some(Boolean);
  const total = list.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  // Deleting the last entry of the last page leaves the address one page too far.
  useEffect(() => {
    if (list.data && !list.isPlaceholderData && page > pages) setPage(pages);
  }, [list.data, list.isPlaceholderData, page, pages]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl">Entries</h1>
        <div className="flex flex-wrap gap-3">
          <Button
            variant="secondary"
            onClick={() => exportCsv.mutate()}
            disabled={exportCsv.isPending || total === 0}
          >
            <Download aria-hidden className="size-5" />
            {exportCsv.isPending ? 'Preparing…' : 'Download CSV'}
          </Button>
          <AddEntryButton />
        </div>
      </div>

      <form
        role="search"
        aria-label="Filter entries"
        onSubmit={(event) => event.preventDefault()}
        className="grid grid-cols-2 gap-4 lg:grid-cols-4"
      >
        <MonthFilter value={filter.month} onChange={(value) => setFilter('month', value)} />
        <SelectField
          label="Direction"
          value={filter.type ?? ''}
          onChange={(event) => setFilter('type', event.target.value)}
        >
          <option value="">In and out</option>
          <option value="income">Money in</option>
          <option value="expense">Money out</option>
        </SelectField>
        <SelectField
          label="Category"
          value={filter.category ?? ''}
          onChange={(event) => setFilter('category', event.target.value)}
        >
          <option value="">Every category</option>
          {(filter.type ? categoriesFor(filter.type) : ALL_CATEGORIES).map((name) => (
            <option key={name}>{name}</option>
          ))}
        </SelectField>
        <SearchFilter value={filter.q ?? ''} />
      </form>

      {list.error ? (
        <LoadError error={list.error} onRetry={() => list.refetch()} />
      ) : !list.data ? (
        <Loading what="entries" />
      ) : total === 0 ? (
        <div className="bg-sheet px-4 py-10">
          {filtered ? (
            <p>
              No entries match these filters.{' '}
              <button type="button" className="link" onClick={clearFilters}>
                Clear filters
              </button>
            </p>
          ) : (
            <p className="text-ink-soft">
              No entries yet. Add your pay or your last purchase to start.
            </p>
          )}
        </div>
      ) : (
        <div
          aria-busy={list.isPlaceholderData}
          className="space-y-4 transition-opacity aria-busy:opacity-60"
        >
          <EntryTable entries={list.data.items} caption="Entries, newest first" />
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p role="status" className="text-ink-soft">
              {total === 1 ? '1 entry' : `${total.toLocaleString('en-US')} entries`}
              {pages > 1 && `, page ${page} of ${pages}`}
            </p>
            {pages > 1 && (
              <nav aria-label="Pages" className="flex gap-3">
                <Button variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                  Newer
                </Button>
                <Button
                  variant="secondary"
                  disabled={page >= pages}
                  onClick={() => setPage(page + 1)}
                >
                  Older
                </Button>
              </nav>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function MonthFilter({ value, onChange }: { value?: string; onChange: (month: string) => void }) {
  const today = useClientValue(todayLocal);
  const months = today
    ? Array.from({ length: MONTHS_OFFERED }, (_, i) => addMonths(monthOf(today), -i))
    : [];
  // The overview can link to a month outside the usual range.
  if (value && !months.includes(value)) months.unshift(value);
  return (
    <SelectField
      label="Month"
      value={value ?? ''}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">All time</option>
      {months.map((month) => (
        <option key={month} value={month}>
          {formatMonth(month)}
        </option>
      ))}
    </SelectField>
  );
}

/** Waits for a pause in typing before it searches. */
function SearchFilter({ value }: { value: string }) {
  const [text, setText] = useState(value);
  const [applied, setApplied] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  // The filter changed. Unless that was this box's own doing, show the new text.
  if (value !== applied) {
    setApplied(value);
    if (value !== text.trim()) setText(value);
  }

  return (
    <TextField
      label="Description contains"
      type="search"
      maxLength={200}
      value={text}
      onChange={(event) => {
        const next = event.target.value;
        setText(next);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setFilter('q', next.trim()), 300);
      }}
    />
  );
}
