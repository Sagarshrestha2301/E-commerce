import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "src/generated/**",
    // Local tooling and outputs that Git ignores; linting them reports
    // warnings about code the repository does not own.
    ".agents/**",
    ".claude/**",
    ".freebuff/**",
    "visual-review/**",
    "next-env.d.ts"
  ]),
  {
    rules: {
      // Client data fetching intentionally loads via effect; these next-gen
      // compiler rules flag that established pattern and server-side Date use.
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/purity": "off"
    }
  }
]);
