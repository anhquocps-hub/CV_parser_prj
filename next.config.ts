import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The fonts are read from disk, so the server needs a copy of them.
  outputFileTracingIncludes: {
    "/api/export": ["./assets/fonts/*.ttf"],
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
