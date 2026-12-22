import Link from 'next/link';
import { buttonClass } from '@/components/Button';
import { SampleSheet } from '@/components/SampleSheet';
import { ThemeToggle } from '@/components/ThemeToggle';
import { Wordmark } from '@/components/Wordmark';

const FACTS = [
  {
    title: 'Totals you can check',
    body: 'Every amount is kept to the exact cent, and every category opens the entries behind it.',
  },
  {
    title: 'Budgets by category',
    body: 'Set a monthly limit for food, transport or anything else, and see what’s left of it.',
  },
  {
    title: 'Your data leaves with you',
    body: 'Download everything as a spreadsheet file, or delete your account and all of it at once.',
  },
];

export default function HomePage() {
  return (
    <div className="mx-auto max-w-6xl px-5">
      <header className="flex items-center justify-between gap-4 py-4">
        <Wordmark />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Link href="/login" className="link px-2 py-2.5">
            Sign in
          </Link>
        </div>
      </header>

      <main>
        <div className="grid items-center gap-12 py-10 lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:py-20">
          <div>
            <h1 className="text-5xl leading-[1.02] font-extrabold tracking-[-0.035em] [font-stretch:125%] sm:text-6xl xl:text-7xl">
              See where the month went.
            </h1>
            <p className="mt-6 max-w-[46ch] text-lg leading-relaxed text-ink-soft">
              Write down what comes in and what goes out. Finance Tracker adds it up by month and by
              category, so the answer is there when you want it.
            </p>
            <Link href="/register" className={`${buttonClass()} mt-8 min-h-12 px-6 text-lg`}>
              Create an account
            </Link>
          </div>
          <SampleSheet />
        </div>

        <dl className="grid gap-8 border-t border-line py-12 md:grid-cols-3 md:gap-12">
          {FACTS.map((fact) => (
            <div key={fact.title}>
              <dt className="text-lg font-bold">{fact.title}</dt>
              <dd className="mt-2 leading-relaxed text-ink-soft">{fact.body}</dd>
            </div>
          ))}
        </dl>
      </main>
    </div>
  );
}
