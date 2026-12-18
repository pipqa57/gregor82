import type { NextConfig } from "next";

import path from "node:path";

import { config as loadEnvironment } from "dotenv";

loadEnvironment({
  path: path.resolve(process.cwd(), "../../.env"),

  override: false,
});

const nextConfig: NextConfig = {
  reactStrictMode: true,

  transpilePackages: [
    "@orbit/shared",
  ],

  env: {
    NEXT_PUBLIC_SERVER_URL:
      process.env.NEXT_PUBLIC_SERVER_URL ??
      "http://localhost:4000",

    NEXT_PUBLIC_QA:
      process.env.NEXT_PUBLIC_QA ??
      "false",
  },

  experimental: {
    optimizePackageImports: [
      "lucide-react",
      "framer-motion",
      "@react-three/drei",
    ],
  },
};

export default nextConfig;
