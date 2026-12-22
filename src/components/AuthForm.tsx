'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { PASSWORD_MIN_LENGTH } from '@shared/password';
import { api, ApiError, type Credentials } from '@/lib/api';
import { Button } from './Button';
import { TextField } from './Field';
import { FormError } from './Notice';

const COPY = {
  login: { submit: 'Sign in', busy: 'Signing in…' },
  register: { submit: 'Create account', busy: 'Creating account…' },
};

export function AuthForm({ mode, next }: { mode: 'login' | 'register'; next: string }) {
  const router = useRouter();
  const client = useQueryClient();
  const [visible, setVisible] = useState(false);
  const submit = useMutation({
    mutationFn: (body: Credentials) => (mode === 'login' ? api.login(body) : api.register(body)),
    onSuccess: (user) => {
      // Nothing cached for a previous account may show up in this one.
      client.clear();
      client.setQueryData(['user'], user);
      router.replace(next);
    },
  });

  const fields = submit.error instanceof ApiError ? submit.error.fields : {};
  const hasFieldErrors = Boolean(fields.email || fields.password);
  // Stay busy while the next page loads.
  const busy = submit.isPending || submit.isSuccess;

  return (
    <form
      method="post"
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (busy) return;
        const data = new FormData(event.currentTarget);
        submit.mutate({ email: String(data.get('email')), password: String(data.get('password')) });
      }}
    >
      {submit.error && !hasFieldErrors && <FormError>{submit.error.message}</FormError>}
      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        error={fields.email}
      />
      <div>
        <TextField
          label="Password"
          name="password"
          type={visible ? 'text' : 'password'}
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          required
          minLength={mode === 'register' ? PASSWORD_MIN_LENGTH : undefined}
          hint={mode === 'register' ? `At least ${PASSWORD_MIN_LENGTH} characters.` : undefined}
          error={fields.password}
        />
        <label className="mt-3 inline-flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="size-4 accent-in"
            checked={visible}
            onChange={(event) => setVisible(event.target.checked)}
          />
          Show password
        </label>
      </div>
      <Button type="submit" disabled={busy} className="w-full">
        {busy ? COPY[mode].busy : COPY[mode].submit}
      </Button>
    </form>
  );
}
