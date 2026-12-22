import type { Metadata } from "next";
import AccountSettings from "@/components/AccountSettings";
import AppShell from "@/components/AppShell";

export const metadata: Metadata = { title: "Account" };

export default function AccountPage() {
  return (
    <AppShell
      eyebrow="YOUR PERSONAL SPACE"
      title="Your account."
      subtitle="Keep it secure, or close it for good."
    >
      <AccountSettings />
    </AppShell>
  );
}
