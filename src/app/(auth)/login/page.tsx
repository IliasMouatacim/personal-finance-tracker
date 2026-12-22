import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthForm } from '@/components/AuthForm';
import { safeNext } from '@/lib/paths';

export const metadata: Metadata = { title: 'Sign in' };

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const { next } = await searchParams;
  return (
    <>
      <h1 className="mb-8 text-3xl">Sign in</h1>
      <AuthForm mode="login" next={safeNext(typeof next === 'string' ? next : null)} />
      <p className="mt-6 text-ink-soft">
        New here?{' '}
        <Link className="link" href="/register">
          Create an account
        </Link>
      </p>
    </>
  );
}
