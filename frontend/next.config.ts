import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  allowedDevOrigins: ["127.0.0.1"],
  cacheComponents: false,
  partialPrefetching: false,
  async redirects() {
    return [
      // Legacy program management pages were replaced by the programme workflow.
      { source: "/programs", destination: "/programmes", permanent: false },
      { source: "/programs/:path*", destination: "/programmes", permanent: false },
    ];
  },
  async rewrites() {
    const apiUrl = process.env.API_PROXY_TARGET || "http://127.0.0.1:8000";

    return [
      {
        source: "/sanctum/:path*",
        destination: `${apiUrl}/sanctum/:path*`,
      },
      {
        source: "/api/:path*",
        destination: `${apiUrl}/api/:path*`,
      },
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
