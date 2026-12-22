"use client";
import {
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { useEffect, useState } from "react";
import { ApiError } from "@/lib/api";
import { leaveTo } from "@/lib/leave";

function createClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // Asking again only helps when the request never got a real answer.
        retry: (count, error) =>
          count < 2 &&
          error instanceof ApiError &&
          (error.status === 0 || error.status >= 500),
      },
    },
    queryCache: new QueryCache({
      onError: (error) => {
        if (error instanceof ApiError && error.code === "unauthenticated")
          leaveTo(
            `/login?next=${encodeURIComponent(window.location.pathname)}`,
          );
      },
    }),
  });
}

export function Providers({
  children,
  nonce,
}: {
  children: React.ReactNode;
  nonce?: string;
}) {
  const [client] = useState(createClient);
  useEffect(() => {
    // Earlier versions kept the sign-in token here, where any script could read it.
    localStorage.removeItem("token");
    localStorage.removeItem("userEmail");
  }, []);
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      nonce={nonce}
    >
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    </ThemeProvider>
  );
}
