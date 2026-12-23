import type { NextConfig } from "next";

const WEEK = 60 * 60 * 24 * 7;

const SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), browsing-topics=()" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // The Docker image runs from the small self-contained build.
  output: process.env.DOCKER_BUILD ? "standalone" : undefined,
  // Paper pages and answer keys are read from disk at request time, so ship them with these routes.
  outputFileTracingIncludes: {
    "/api/papers/**": ["./content/papers/**/*"],
    "/papers/**": ["./content/papers/**/*.json"],
    "/papers": ["./content/papers/index*.json"],
    "/progress": ["./content/papers/index*.json"],
    "/report": ["./content/papers/index*.json"],
  },
  async headers() {
    return [
      { source: "/:path*", headers: SECURITY_HEADERS },
      { source: "/art/:path*", headers: [{ key: "Cache-Control", value: `public, max-age=${WEEK}, stale-while-revalidate=${WEEK * 4}` }] },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
