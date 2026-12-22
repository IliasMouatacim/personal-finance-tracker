import type { NextConfig } from 'next';

/**
 * The browser only ever talks to this app's own origin; /api is forwarded to
 * the Express server. That keeps the session cookie first-party.
 * NEXT_PUBLIC_API_URL is the name version 0.1 used, still honored.
 */
function apiOrigin(): string {
  const configured = (process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL)?.trim();
  if (!configured) {
    if (process.env.VERCEL) throw new Error('Set API_URL to the address of the API server.');
    return 'http://localhost:3001';
  }
  return new URL(configured).origin;
}

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiOrigin()}/api/:path*` }];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
        ],
      },
    ];
  },
};

export default nextConfig;
