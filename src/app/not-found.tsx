import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-5 py-24">
      <h1 className="text-3xl">There’s no page here</h1>
      <p className="mt-3 text-ink-soft">The link may be old, or the address may have a typo.</p>
      <p className="mt-6">
        <Link className="link" href="/dashboard">
          Go to your overview
        </Link>
      </p>
    </main>
  );
}
