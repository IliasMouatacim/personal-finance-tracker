'use client';

import { Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { formatDay } from '@shared/dates';
import { formatMoney } from '@shared/money';
import type { Transaction } from '@shared/types';
import { useDeleteTransaction } from '@/lib/queries';
import { Button, IconButton } from './Button';
import { Dialog } from './Dialog';
import { EntryDialog } from './EntryDialog';
import { FormError } from './Notice';
import { useToast } from './Toaster';

type Action = { kind: 'edit' | 'delete'; entry: Transaction };

/** Entries on green-bar paper, with a way to edit or delete each one. */
export function EntryTable({ entries, caption }: { entries: Transaction[]; caption: string }) {
  const [action, setAction] = useState<Action | null>(null);
  const close = () => setAction(null);

  return (
    <>
      <table className="w-full bg-sheet">
        <caption className="sr-only">{caption}</caption>
        <thead className="text-left text-sm text-ink-soft">
          <tr className="border-b border-line">
            <th scope="col" className="hidden px-4 py-2.5 font-medium sm:table-cell">
              Date
            </th>
            <th scope="col" className="px-4 py-2.5 font-medium">
              Description
            </th>
            <th scope="col" className="hidden px-4 py-2.5 font-medium md:table-cell">
              Category
            </th>
            <th scope="col" className="px-2 py-2.5 text-right font-medium sm:px-4">
              Amount
            </th>
            <th scope="col" className="w-0">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => (
            <tr key={entry.id} className="odd:bg-band">
              <td className="hidden px-4 whitespace-nowrap text-ink-soft tabular-nums sm:table-cell">
                {formatDay(entry.date)}
              </td>
              <td className="px-4 py-2 wrap-anywhere">
                {entry.description}
                <span className="block text-sm text-ink-soft sm:hidden">
                  {formatDay(entry.date)}
                </span>
                <span className="block text-sm text-ink-soft md:hidden">{entry.category}</span>
              </td>
              <td className="hidden px-4 text-ink-soft md:table-cell">{entry.category}</td>
              <td
                className={`px-2 text-right whitespace-nowrap tabular-nums sm:px-4 ${
                  entry.type === 'income' ? 'font-semibold text-in-text' : ''
                }`}
              >
                {entry.type === 'income' ? '+' : '-'}
                {formatMoney(entry.amountCents)}
              </td>
              <td className="pr-1 whitespace-nowrap">
                <IconButton
                  label={`Edit ${entry.description}`}
                  onClick={() => setAction({ kind: 'edit', entry })}
                  className="max-sm:w-9"
                >
                  <Pencil aria-hidden className="size-4" />
                </IconButton>
                <IconButton
                  label={`Delete ${entry.description}`}
                  onClick={() => setAction({ kind: 'delete', entry })}
                  className="max-sm:w-9"
                >
                  <Trash2 aria-hidden className="size-4" />
                </IconButton>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {action?.kind === 'edit' && <EntryDialog entry={action.entry} onClose={close} />}
      {action?.kind === 'delete' && <DeleteDialog entry={action.entry} onClose={close} />}
    </>
  );
}

function DeleteDialog({ entry, onClose }: { entry: Transaction; onClose: () => void }) {
  const toast = useToast();
  const remove = useDeleteTransaction();
  return (
    <Dialog title="Delete this entry?" onClose={onClose}>
      <p className="mb-6 leading-relaxed wrap-anywhere">
        {entry.description}, {formatMoney(entry.amountCents)} on {formatDay(entry.date)}. This can’t
        be undone.
      </p>
      {remove.error && <FormError>{remove.error.message}</FormError>}
      <div className="mt-5 flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose}>
          Keep entry
        </Button>
        <Button
          variant="danger"
          disabled={remove.isPending}
          onClick={() =>
            remove.mutate(entry.id, {
              onSuccess: () => {
                toast('Entry deleted');
                onClose();
              },
            })
          }
        >
          {remove.isPending ? 'Deleting…' : 'Delete entry'}
        </Button>
      </div>
    </Dialog>
  );
}
