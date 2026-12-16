import type { NextConfig } from "next";

// Where the Express API runs. The browser never calls it directly: it calls /api/* on
// this site, and Next.js forwards the request. To the browser it's all ONE site, so the
// login cookie is a normal first-party cookie (no cross-site cookie trouble, no CORS).
const API_URL = process.env.API_URL ?? "http://localhost:3001";

const nextConfig: NextConfig = {
  // Tailwind CSS v4 runs as a Turbopack loader on every .css file
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API_URL}/:path*` }];
  },
};

export default nextConfig;
