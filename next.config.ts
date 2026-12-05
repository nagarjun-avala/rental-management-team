import type { NextConfig } from "next";

const API = process.env.SERVER_API_URL ?? "http://localhost:4000";

const nextConfig: NextConfig = {
  // Browser calls go to /api/* on this app's own origin and are proxied to the server,
  // so the admin refresh-token cookie stays first-party.
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API}/:path*` }];
  },
  images: { unoptimized: true },
  // The console is for staff only.
  async headers() {
    return [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }, { key: "X-Frame-Options", value: "DENY" }] }];
  },
};

export default nextConfig;
