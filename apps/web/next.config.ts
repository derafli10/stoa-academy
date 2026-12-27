import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  transpilePackages: ["@stoa/assessment-engine", "@stoa/shared-types"],
};

export default nextConfig;
