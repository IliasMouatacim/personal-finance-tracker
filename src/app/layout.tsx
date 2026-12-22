import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import '@fontsource-variable/archivo/wdth.css';
import './globals.css';
import { Providers } from '@/components/Providers';

export const metadata: Metadata = {
  title: { default: 'Finance Tracker', template: '%s | Finance Tracker' },
  description:
    'Record what comes in and what goes out, set budgets, and see where each month went.',
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#eef4f0' },
    { media: '(prefers-color-scheme: dark)', color: '#0b1613' },
  ],
};

/** Runs before the first paint, so a saved theme never flashes the other one. */
const APPLY_THEME = `try{var t=localStorage.getItem('theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Reading the nonce also makes every page render per request, which the policy needs.
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-dvh antialiased">
        <script
          nonce={nonce}
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: APPLY_THEME }}
        />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
