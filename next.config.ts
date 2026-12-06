import type { NextConfig } from "next";
import { NOINDEX_HEADER, NOINDEX_HOSTS, SECURITY_HEADERS } from "./lib/release/securityHeaders.ts";

// AVK-PROD-03A (C6): security headers on every route; noindex on the interim host (I-1).
// HSTS stays Vercel's default (not set here, no preload).
const nextConfig: NextConfig = {
  // AVK-FACE-V3-PRD-READY-02 (PR48, OD-PR-10 L-1): do not advertise the framework in an X-Powered-By header.
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: [...SECURITY_HEADERS] },
      ...NOINDEX_HOSTS.map((host) => ({
        source: "/:path*",
        has: [{ type: "host" as const, value: host }],
        headers: [{ ...NOINDEX_HEADER }],
      })),
    ];
  },
};

export default nextConfig;
