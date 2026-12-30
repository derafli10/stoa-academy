import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // The development server would print the input of server actions, which includes learner text.
  logging: { serverFunctions: false },
  transpilePackages: ["@stoa/assessment-engine", "@stoa/shared-types"],
};

export default nextConfig;
