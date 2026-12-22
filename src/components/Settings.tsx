'use client';

import { useMutation } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { PASSWORD_MIN_LENGTH } from '@shared/password';
import { api, ApiError } from '@/lib/api';
import { downloadTransactions } from '@/lib/download';
import { leaveTo } from '@/lib/leave';
import { useUser } from '@/lib/queries';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { TextField } from './Field';
import { FormError, LoadError } from './Notice';
import { useToast } from './Toaster';

export function Settings() {
  const user = useUser();
  return (
    <div className="max-w-3xl">
      <h1 className="mb-6 text-2xl">Settings</h1>
      {user.error && <LoadError error={user.error} onRetry={() => user.refetch()} />}
      <div className="divide-y divide-line border-y border-line">
        <Section title="Account">
          <p className="wrap-anywhere">
            {user.data ? `Signed in as ${user.data.email}` : 'Loading your account…'}
          </p>
        </Section>
        <Section title="Password">
          <PasswordForm />
        </Section>
        <Section title="Your data">
          <ExportData />
        </Section>
        <Section title="Delete account">
          <DeleteAccount />
        </Section>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-3 py-7 sm:grid-cols-[11rem_1fr] sm:gap-8">
      <h2 className="text-base">{title}</h2>
      <div>{children}</div>
    </section>
  );
}

function PasswordForm() {
  const toast = useToast();
  const form = useRef<HTMLFormElement>(null);
  const change = useMutation({
    mutationFn: api.changePassword,
    onSuccess: () => {
      form.current?.reset();
      toast('Password changed');
    },
  });
  const fields = change.error instanceof ApiError ? change.error.fields : {};
  const hasFieldErrors = Object.keys(fields).length > 0;

  return (
    <form
      ref={form}
      method="post"
      className="max-w-sm space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (change.isPending) return;
        const data = new FormData(event.currentTarget);
        change.mutate({
          currentPassword: String(data.get('currentPassword')),
          newPassword: String(data.get('newPassword')),
        });
      }}
    >
      {change.error && !hasFieldErrors && <FormError>{change.error.message}</FormError>}
      <TextField
        label="Current password"
        name="currentPassword"
        type="password"
        autoComplete="current-password"
        required
        error={fields.currentPassword}
      />
      <TextField
        label="New password"
        name="newPassword"
        type="password"
        autoComplete="new-password"
        required
        minLength={PASSWORD_MIN_LENGTH}
        hint={`At least ${PASSWORD_MIN_LENGTH} characters. Your other devices will be signed out.`}
        error={fields.newPassword}
      />
      <Button type="submit" variant="secondary" disabled={change.isPending}>
        {change.isPending ? 'Changing…' : 'Change password'}
      </Button>
    </form>
  );
}

function ExportData() {
  const toast = useToast();
  const download = useMutation({
    mutationFn: () => downloadTransactions({}),
    onError: (error) => toast(error.message),
  });
  return (
    <>
      <p className="mb-4 text-ink-soft">
        Every entry you have recorded, as a CSV file that any spreadsheet can open.
      </p>
      <Button variant="secondary" disabled={download.isPending} onClick={() => download.mutate()}>
        {download.isPending ? 'Preparing…' : 'Download CSV'}
      </Button>
    </>
  );
}

function DeleteAccount() {
  const [open, setOpen] = useState(false);
  const remove = useMutation({
    mutationFn: api.deleteAccount,
    onSuccess: () => leaveTo('/'),
  });
  const fieldError = remove.error instanceof ApiError ? remove.error.fields.password : undefined;
  const busy = remove.isPending || remove.isSuccess;

  return (
    <>
      <p className="mb-4 text-ink-soft">
        Removes your account, entries and budgets for good. Download your data first if you want a
        copy.
      </p>
      <Button
        variant="danger"
        onClick={() => {
          remove.reset();
          setOpen(true);
        }}
      >
        Delete account
      </Button>
      {open && (
        <Dialog title="Delete your account?" onClose={() => setOpen(false)}>
          <form
            method="post"
            className="space-y-5"
            onSubmit={(event) => {
              event.preventDefault();
              if (busy) return;
              const data = new FormData(event.currentTarget);
              remove.mutate({ password: String(data.get('password')) });
            }}
          >
            <p>Everything is removed immediately and can’t be brought back.</p>
            {remove.error && !fieldError && <FormError>{remove.error.message}</FormError>}
            <TextField
              label="Enter your password to confirm"
              name="password"
              type="password"
              autoComplete="current-password"
              autoFocus
              required
              error={fieldError}
            />
            <div className="flex justify-end gap-3">
              <Button variant="secondary" onClick={() => setOpen(false)}>
                Keep account
              </Button>
              <Button type="submit" variant="danger" disabled={busy}>
                {busy ? 'Deleting…' : 'Delete account'}
              </Button>
            </div>
          </form>
        </Dialog>
      )}
    </>
  );
}
