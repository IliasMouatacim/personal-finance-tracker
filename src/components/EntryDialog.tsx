'use client';

import { useState } from 'react';
import { categoriesFor, type TransactionType } from '@shared/categories';
import { todayLocal } from '@shared/dates';
import { centsToDecimal, parseAmount } from '@shared/money';
import type { Transaction } from '@shared/types';
import { ApiError } from '@/lib/api';
import { useSaveTransaction } from '@/lib/queries';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { SelectField, TextField } from './Field';
import { FormError } from './Notice';
import { useToast } from './Toaster';

const TYPES: { value: TransactionType; label: string }[] = [
  { value: 'expense', label: 'Money out' },
  { value: 'income', label: 'Money in' },
];

/** Adds an entry, or edits the one it is given. */
export function EntryDialog({ entry, onClose }: { entry?: Transaction; onClose: () => void }) {
  const toast = useToast();
  const save = useSaveTransaction();
  const [type, setType] = useState<TransactionType>(entry?.type ?? 'expense');
  const [category, setCategory] = useState(entry?.category ?? '');
  const [amountError, setAmountError] = useState<string>();

  const fields = save.error instanceof ApiError ? save.error.fields : {};
  const hasFieldErrors = Object.keys(fields).length > 0;

  const changeType = (next: TransactionType) => {
    setType(next);
    if (!categoriesFor(next).includes(category)) setCategory('');
  };

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (save.isPending) return;
    const data = new FormData(event.currentTarget);
    const amountCents = parseAmount(String(data.get('amount')));
    if (!amountCents) {
      setAmountError('Enter an amount above zero, like 12.50.');
      return;
    }
    setAmountError(undefined);
    save.mutate(
      {
        id: entry?.id,
        input: {
          type,
          category,
          amountCents,
          description: String(data.get('description')),
          date: String(data.get('date')),
        },
      },
      {
        onSuccess: () => {
          toast(entry ? 'Entry saved' : 'Entry added');
          onClose();
        },
      },
    );
  };

  return (
    <Dialog title={entry ? 'Edit entry' : 'Add entry'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-5">
        {save.error && !hasFieldErrors && <FormError>{save.error.message}</FormError>}
        <fieldset>
          <legend className="sr-only">Direction</legend>
          <div className="grid grid-cols-2 rounded-md border border-control p-1">
            {TYPES.map(({ value, label }) => (
              <label
                key={value}
                className="flex min-h-10 cursor-pointer items-center justify-center rounded-sm font-semibold text-ink-soft has-checked:bg-in has-checked:text-on-in has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-in"
              >
                <input
                  type="radio"
                  name="type"
                  value={value}
                  checked={type === value}
                  onChange={() => changeType(value)}
                  className="sr-only"
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <TextField
          label="Amount in dollars"
          name="amount"
          inputMode="decimal"
          autoComplete="off"
          autoFocus
          required
          placeholder="0.00"
          defaultValue={entry ? centsToDecimal(entry.amountCents) : ''}
          error={amountError ?? fields.amountCents}
        />
        <TextField
          label="Description"
          name="description"
          autoComplete="off"
          required
          maxLength={200}
          defaultValue={entry?.description}
          error={fields.description}
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField
            label="Category"
            required
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            error={fields.category}
          >
            {/* An entry from an older version may have a category that is no longer offered. */}
            {category && !categoriesFor(type).includes(category) && <option>{category}</option>}
            <option value="" disabled>
              Choose one
            </option>
            {categoriesFor(type).map((name) => (
              <option key={name}>{name}</option>
            ))}
          </SelectField>
          <TextField
            label="Date"
            name="date"
            type="date"
            required
            min="1970-01-01"
            max="2099-12-31"
            defaultValue={entry?.date ?? todayLocal()}
            error={fields.date}
          />
        </div>
        <div className="flex justify-end gap-3 pt-1">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? 'Saving…' : entry ? 'Save entry' : 'Add entry'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
