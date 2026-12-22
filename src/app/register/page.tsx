import type { Metadata } from "next";
import RegisterForm from "@/components/RegisterForm";
import AuthShell from "@/components/AuthShell";
import { safeNext } from "@/lib/paths";
export const metadata: Metadata = { title: "Create an account" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { next } = await searchParams;
  return (
    <AuthShell
      title="Your fresh start."
      subtitle="A new account. A fresh perspective on your money."
    >
      <RegisterForm next={safeNext(next)} />
    </AuthShell>
  );
}
