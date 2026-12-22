import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthForm } from '@/components/AuthForm';

export const metadata: Metadata = { title: 'Create an account' };

export default function RegisterPage() {
  return (
    <>
      <h1 className="mb-8 text-3xl">Create an account</h1>
      <AuthForm mode="register" next="/dashboard" />
      <p className="mt-6 text-ink-soft">
        Already have one?{' '}
        <Link className="link" href="/login">
          Sign in
        </Link>
      </p>
    </>
  );
}
