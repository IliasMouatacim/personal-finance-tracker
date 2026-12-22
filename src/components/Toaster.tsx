'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';

const ToastContext = createContext<(message: string) => void>(() => {});

/** Confirms an action in a few words, on screen and to screen readers. */
export const useToast = () => useContext(ToastContext);

export function Toaster({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<{ message: string; id: number } | null>(null);
  const show = useCallback((message: string) => setToast({ message, id: Date.now() }), []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext value={show}>
      {children}
      <div
        role="status"
        className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-5"
      >
        {toast && (
          <p key={toast.id} className="rounded-md bg-ink px-4 py-2.5 font-medium text-sheet">
            {toast.message}
          </p>
        )}
      </div>
    </ToastContext>
  );
}
