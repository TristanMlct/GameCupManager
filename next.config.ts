import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Pas d'optimisation d'images : on n'embarque pas sharp dans l'image Docker.
  images: { unoptimized: true },
  outputFileTracingExcludes: {
    "*": ["node_modules/@img/**", "node_modules/sharp/**"],
  },
};

export default nextConfig;
