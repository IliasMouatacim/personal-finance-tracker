import Link from 'next/link';
import { ThemeToggle } from '@/components/ThemeToggle';
import { Wordmark } from '@/components/Wordmark';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col px-5">
      <header className="flex items-center justify-between py-4">
        <Link href="/" className="flex min-h-11 items-center">
          <Wordmark />
        </Link>
        <ThemeToggle />
      </header>
      <main className="mx-auto w-full max-w-md py-10 sm:py-16">{children}</main>
    </div>
  );
}
