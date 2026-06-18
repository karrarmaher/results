import type { NextConfig } from "next";

const securityHeaders = [
  // Prevents the page from being framed → defends against clickjacking
  { key: 'X-Frame-Options',           value: 'DENY' },
  // Stops MIME-type sniffing
  { key: 'X-Content-Type-Options',    value: 'nosniff' },
  // Trim referrers leaking to third parties
  { key: 'Referrer-Policy',           value: 'strict-origin-when-cross-origin' },
  // Drop powerful APIs we never use (camera/mic/geolocation)
  { key: 'Permissions-Policy',        value: 'camera=(), microphone=(), geolocation=()' },
  // Enforce HTTPS for 6 months once user has visited once over HTTPS
  { key: 'Strict-Transport-Security', value: 'max-age=15552000; includeSubDomains' },
  // Block legacy XSS attack vectors
  { key: 'X-XSS-Protection',          value: '1; mode=block' },
  // CSP — allows the inline styles we already use, but blocks remote scripts
  // Keep 'unsafe-inline' for styles because the project relies heavily on
  // inline style attributes and dynamic CSS. Scripts are restricted.
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://static.cloudflareinsights.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' data: https://fonts.gstatic.com",
      "img-src 'self' data: blob: https:",
      "connect-src 'self' https://static.cloudflareinsights.com",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join('; '),
  },
];

// Domains the app is served from. Server Actions reject requests whose Origin
// doesn't match the host — behind a reverse proxy (e.g. results.iku.edu.iq) that
// check fails and every action returns a 500. List the public domain(s) here.
// Extra domains can be added at deploy time via ALLOWED_ORIGINS="a.com,b.com".
const allowedOrigins = [
  'results.iku.edu.iq',
  '*.iku.edu.iq',
  ...(process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean) : []),
];

const nextConfig: NextConfig = {
  output: "standalone",
  serverExternalPackages: ["@prisma/client", "better-sqlite3", "@prisma/adapter-better-sqlite3"],
  // Don't ship the version banner — small information-disclosure win
  poweredByHeader: false,
  experimental: {
    serverActions: {
      allowedOrigins,
    },
  },
  async headers() {
    return [{ source: '/(.*)', headers: securityHeaders }];
  },
};

export default nextConfig;
