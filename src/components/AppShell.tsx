'use client';

import { useMutation } from '@tanstack/react-query';
import { LogOut } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { api } from '@/lib/api';
import { leaveTo } from '@/lib/leave';
import { IconButton } from './Button';
import { ThemeToggle } from './ThemeToggle';
import { useToast } from './Toaster';
import { Wordmark } from './Wordmark';

const LINKS = [
  { href: '/dashboard', label: 'Overview' },
  { href: '/transactions', label: 'Entries' },
  { href: '/budgets', label: 'Budgets' },
  { href: '/settings', label: 'Settings' },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const toast = useToast();
  const signOut = useMutation({
    mutationFn: api.logout,
    // A full page load drops everything held in memory for this account.
    onSuccess: () => leaveTo('/login'),
    onError: (error) => toast(error.message),
  });

  return (
    <>
      <a
        href="#content"
        className="sr-only z-50 rounded-md bg-ink px-4 py-2 text-sheet focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <header className="border-b border-line bg-sheet">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 px-5">
          <Link href="/dashboard" className="flex min-h-14 items-center">
            <Wordmark />
          </Link>
          <nav
            aria-label="Main"
            className="order-last -mx-3 w-full sm:order-none sm:mx-0 sm:w-auto"
          >
            <ul className="flex">
              {LINKS.map(({ href, label }) => (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={pathname === href ? 'page' : undefined}
                    className="flex min-h-12 items-center border-b-3 pt-[3px] sm:min-h-14 border-transparent px-3 font-medium text-ink-soft -outline-offset-2 hover:text-ink aria-[current]:border-in aria-[current]:text-ink"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="ml-auto flex">
            <ThemeToggle />
            <IconButton
              label="Sign out"
              onClick={() => signOut.mutate()}
              disabled={signOut.isPending}
            >
              <LogOut aria-hidden className="size-5" />
            </IconButton>
          </div>
        </div>
      </header>
      <main id="content" tabIndex={-1} className="mx-auto max-w-6xl px-5 py-8 outline-none">
        {children}
      </main>
    </>
  );
}
