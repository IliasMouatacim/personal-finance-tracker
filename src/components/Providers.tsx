'use client';

import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { ApiError } from '@/lib/api';
import { leaveTo } from '@/lib/leave';
import { Toaster } from './Toaster';

const sessionEnded = (error: unknown) =>
  error instanceof ApiError && error.code === 'unauthenticated';

function createClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // Asking again only helps when the request never got a real answer.
        retry: (count, error) =>
          count < 2 && error instanceof ApiError && (error.status === 0 || error.status >= 500),
      },
    },
    queryCache: new QueryCache({
      onError: (error) => {
        // A full page load also drops everything cached for the old session.
        if (sessionEnded(error)) {
          leaveTo(`/login?next=${encodeURIComponent(window.location.pathname)}`);
        }
      },
    }),
  });
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(createClient);
  return (
    <QueryClientProvider client={client}>
      <Toaster>{children}</Toaster>
    </QueryClientProvider>
  );
}
