import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores([
    "**/node_modules/**",
    "**/.next/**",
    "**/next-env.d.ts",
    ".agents/**",
    ".claude/**",
  ]),
  tseslint.configs.strict,
  { files: ["apps/web/**/*.{ts,tsx}"], extends: [nextVitals], settings: { next: { rootDir: "apps/web" } } },
  { files: ["**/*.test.ts"], rules: { "@typescript-eslint/no-non-null-assertion": "off" } },
]);
