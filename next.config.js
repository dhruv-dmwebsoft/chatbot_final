/** @type {import('next').NextConfig} */
const nextConfig = {
  async headers() {
    // Dev needs 'unsafe-inline' for Next's HMR bootstrap inline scripts and
    // 'unsafe-eval' for webpack's eval-based dev runtime / Fast Refresh —
    // without it React never hydrates. Production keeps script-src strict —
    // all our scripts are external (theme-init.js, /_next/static chunks).
    const isDev = process.env.NODE_ENV !== 'production';
    const scriptSrc = `script-src 'self'${isDev ? " 'unsafe-inline' 'unsafe-eval'" : ''}`;

    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              scriptSrc,
              // Inline style attributes are used throughout the UI (React style prop).
              "style-src 'self' 'unsafe-inline'",
              // Base64 upload/images and blob streams (image_data using blob).
              "img-src 'self' data: blob:",
              "font-src 'self' data:",
              "connect-src 'self'",
              "frame-ancestors 'none'",
              "base-uri 'self'",
              "form-action 'self'",
            ].join('; '),
          },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
        ],
      },
    ];
  },
};

module.exports = nextConfig;