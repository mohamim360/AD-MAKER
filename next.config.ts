import type { NextConfig } from "next";

const pageExtensions = ["tsx", "ts", "jsx", "js"];

const nextConfig: NextConfig = {
  // Files named `page.dev.tsx` are routes in development and do not exist in production.
  pageExtensions:
    process.env.NODE_ENV === "development"
      ? ["dev.tsx", ...pageExtensions]
      : pageExtensions,
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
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
