'use client';

import { useEffect } from 'react';
import { Button } from '@/components/Button';

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto max-w-xl px-5 py-24">
      <h1 className="text-3xl">This page stopped working</h1>
      <p className="mt-3 mb-6 text-ink-soft">
        Your entries are safe. Loading it again usually helps.
      </p>
      <Button onClick={reset}>Load again</Button>
    </main>
  );
}
