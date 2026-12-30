import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Live code must never read sample data. Demo code may use the features, not the other way round.
    files: ["src/features/**", "src/components/shared/**", "src/components/ui/**", "src/components/workspace/**", "src/lib/workspace/live/**"],
    rules: { "no-restricted-imports": ["error", { patterns: ["@/lib/demo/*", "@/components/demo/*", "**/demo/**"] }] },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "node_modules/**"]),
]);

export default eslintConfig;
