import type { NextConfig } from "next";

const API = process.env.SERVER_API_URL ?? "http://localhost:4000";

const nextConfig: NextConfig = {
  // Browser calls go to /api/* on this app's own origin and are proxied to the server,
  // so the admin refresh-token cookie stays first-party.
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API}/:path*` }];
  },
  images: { unoptimized: true },
  // The console is for staff only. Security headers on every page (not the proxied /api responses, which get the
  // server's own): no framing (clickjacking), no MIME sniffing, no full URLs in Referer, no camera/mic/location APIs.
  async headers() {
    return [
      {
        source: "/((?!api/).*)",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
