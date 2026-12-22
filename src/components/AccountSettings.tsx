"use client";
import { useState } from "react";
import { KeyRound, Trash2 } from "lucide-react";
import { PASSWORD_MIN_LENGTH } from "@shared/password";
import { api } from "@/lib/api";
import { leaveTo } from "@/lib/leave";

const messageOf = (err: unknown) =>
  err instanceof Error ? err.message : "Your change couldn’t be saved.";

export default function AccountSettings() {
  return (
    <div className="planning-grid">
      <ChangePassword />
      <DeleteAccount />
    </div>
  );
}

function ChangePassword() {
  const [currentPassword, setCurrent] = useState("");
  const [newPassword, setNew] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setDone(false);
    try {
      await api.changePassword({ currentPassword, newPassword });
      setCurrent("");
      setNew("");
      setDone(true);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel section-panel">
      <div className="panel-heading">
        <div>
          <h2>Change your password</h2>
          <p>Every other device will be signed out.</p>
        </div>
        <span className="round-icon">
          <KeyRound size={18} />
        </span>
      </div>
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
      <form className="plan-form account-form" onSubmit={submit}>
        <label>
          Current password
          <input
            type="password"
            autoComplete="current-password"
            required
            value={currentPassword}
            onChange={(e) => setCurrent(e.target.value)}
          />
        </label>
        <label>
          New password (min. {PASSWORD_MIN_LENGTH} characters)
          <input
            type="password"
            autoComplete="new-password"
            required
            minLength={PASSWORD_MIN_LENGTH}
            value={newPassword}
            onChange={(e) => setNew(e.target.value)}
          />
        </label>
        <button className="button primary" disabled={busy}>
          {busy ? "Changing…" : "Change password"}
        </button>
      </form>
      <p className="form-hint" role="status">
        {done && "Password changed."}
      </p>
    </section>
  );
}

function DeleteAccount() {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.deleteAccount({ password });
      leaveTo("/");
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  }
  return (
    <section className="panel section-panel">
      <div className="panel-heading">
        <div>
          <h2>Delete your account</h2>
          <p>
            Removes your transactions, budgets, goals and sign-in. This can’t be
            undone.
          </p>
        </div>
        <span className="round-icon peach">
          <Trash2 size={18} />
        </span>
      </div>
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
      {open ? (
        <form className="plan-form account-form" onSubmit={submit}>
          <label>
            Enter your password to confirm
            <input
              type="password"
              autoComplete="current-password"
              required
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <button className="button danger" disabled={busy}>
            {busy ? "Deleting…" : "Delete everything"}
          </button>
          <button
            type="button"
            className="button"
            disabled={busy}
            onClick={() => {
              setOpen(false);
              setPassword("");
              setError("");
            }}
          >
            Keep my account
          </button>
        </form>
      ) : (
        <>
          <button className="button" onClick={() => setOpen(true)}>
            Delete account
          </button>
          <p className="form-hint">
            Want a copy first? Export a CSV from your overview.
          </p>
        </>
      )}
    </section>
  );
}
