"use client";
import { useState, useEffect, useRef } from "react";
import { ArrowUpRight, ArrowDownLeft, Trash2, Pencil, X } from "lucide-react";
import TransactionForm from "@/components/TransactionForm";
import { formatDay } from "@shared/dates";
import { formatMoney } from "@shared/money";
import type { Transaction } from "@shared/types";
import { useDeleteTransaction } from "@/lib/queries";
export default function TransactionList({
  transactions,
}: {
  transactions: Transaction[];
}) {
  const [editing, setEditing] = useState<Transaction | null>(null);
  const removal = useDeleteTransaction();
  const deleting = removal.isPending;
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState<string | null>(null);
  async function remove(id: string) {
    setError("");
    try {
      await removal.mutateAsync(id);
      setConfirming(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Couldn’t delete this transaction.",
      );
    }
  }
  return (
    <div>
      {editing && (
        <Editor
          transaction={editing}
          onClose={() => setEditing(null)}
          onSaved={() => setEditing(null)}
        />
      )}
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
      {!transactions.length ? (
        <div className="empty-state">
          <ArrowLeftRightPlaceholder />
          <strong className="block mt-3">
            A little space for a fresh start.
          </strong>
          <p>No transactions to show. Add an entry or adjust your search.</p>
        </div>
      ) : (
        <ul>
          {transactions.map((tx) => (
            <li className="transaction-row" key={tx.id}>
              <span
                className={`round-icon ${tx.type === "expense" ? "peach" : ""}`}
              >
                {tx.type === "income" ? (
                  <ArrowDownLeft size={17} />
                ) : (
                  <ArrowUpRight size={17} />
                )}
              </span>
              <div className="transaction-detail">
                <strong>{tx.description}</strong>
                <p>
                  {tx.category} · {formatDay(tx.date)}
                </p>
              </div>
              <span
                className={`transaction-amount ${tx.type === "income" ? "income" : ""}`}
              >
                {tx.type === "income" ? "+" : "−"}
                {formatMoney(tx.amountCents)}
              </span>
              <button
                className="delete-button"
                onClick={() => setEditing(tx)}
                aria-label={`Edit ${tx.description}`}
              >
                <Pencil size={14} />
              </button>
              {confirming === tx.id ? (
                <div className="flex flex-wrap gap-2 text-xs">
                  <button
                    disabled={deleting}
                    onClick={() => remove(tx.id)}
                    className="confirm-danger"
                  >
                    {deleting ? "Deleting…" : "Confirm delete"}
                  </button>
                  <button
                    disabled={deleting}
                    onClick={() => setConfirming(null)}
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  className="delete-button"
                  onClick={() => setConfirming(tx.id)}
                  aria-label={`Delete ${tx.description}`}
                >
                  <Trash2 size={15} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
function ArrowLeftRightPlaceholder() {
  return (
    <span className="round-icon mx-auto">
      <ArrowUpRight size={18} />
    </span>
  );
}

function Editor({
  transaction,
  onClose,
  onSaved,
}: {
  transaction: Transaction;
  onClose: () => void;
  onSaved: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="edit-dialog"
      aria-labelledby="edit-title"
      onCancel={onClose}
    >
      <div className="panel-heading">
        <div>
          <h2 id="edit-title">A little correction.</h2>
          <p>Update your transaction details.</p>
        </div>
        <button
          className="delete-button"
          aria-label="Close transaction editor"
          onClick={onClose}
        >
          <X size={19} />
        </button>
      </div>
      <TransactionForm transaction={transaction} onSaved={onSaved} />
    </dialog>
  );
}
