import type { Metadata } from "next";
import { headers } from "next/headers";
import "./globals.css";
import "./planning.css";
import { Providers } from "@/components/Providers";

export const metadata: Metadata = {
  title: {
    default: "Ledger — Personal Finance",
    template: "%s — Ledger",
  },
  description: "Track your income, expenses, and spending habits.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Reading the nonce also makes every page render per request, which the
  // content security policy needs.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Providers nonce={nonce}>{children}</Providers>
      </body>
    </html>
  );
}
