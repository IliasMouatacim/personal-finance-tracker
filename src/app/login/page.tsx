import type { Metadata } from "next";
import LoginForm from "@/components/LoginForm";
import AuthShell from "@/components/AuthShell";
import { safeNext } from "@/lib/paths";
export const metadata: Metadata = { title: "Sign in" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { next } = await searchParams;
  return (
    <AuthShell
      title="Welcome back."
      subtitle="Your next good money move starts here."
    >
      <LoginForm next={safeNext(next)} />
    </AuthShell>
  );
}
