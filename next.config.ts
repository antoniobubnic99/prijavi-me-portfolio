import type { NextConfig } from 'next';
import { withSentryConfig } from '@sentry/nextjs';

// Lokalni Supabase (http://127.0.0.1:54321) nije na *.supabase.co, pa ga CSP inače blokira
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const localSupabase = /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(supabaseUrl)
  ? ` ${supabaseUrl} ${supabaseUrl.replace('http', 'ws')}`
  : '';

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://js.stripe.com",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: https:",
      "font-src 'self' data:",
      "frame-src https://js.stripe.com https://hooks.stripe.com",
      `connect-src 'self' https://api.stripe.com https://*.supabase.co wss://*.supabase.co${localSupabase}`,
    ].join('; '),
  },
];

const nextConfig: NextConfig = {
  // PostHog proxy (/ingest -> EU): same-origin, pa CSP connect-src 'self' pokriva analitiku.
  skipTrailingSlashRedirect: true,
  async rewrites() {
    return [
      { source: '/ingest/static/:path*', destination: 'https://eu-assets.i.posthog.com/static/:path*' },
      { source: '/ingest/:path*', destination: 'https://eu.i.posthog.com/:path*' },
    ];
  },
  serverExternalPackages: ['pdf-lib', '@pdf-lib/fontkit', 'mammoth'],
  images: {
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
  },
  experimental: {
    optimizePackageImports: ['lucide-react'],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: securityHeaders,
      },
    ];
  },
};

export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  silent: !process.env.CI,
  widenClientFileUpload: true,
  disableLogger: true,
  automaticVercelMonitors: true,
});
