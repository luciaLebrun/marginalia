import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";

import eslintConfig from "./eslint.config.mjs";

// The pre-commit config: every rule in eslint.config.mjs except the
// type-aware ones, which build a whole TypeScript program and cost seconds per
// commit. `pnpm lint` and CI still run them, so nothing type-aware reaches
// develop unchecked; a commit just no longer waits on them.
const fastConfig = defineConfig([
  ...eslintConfig,
  {
    files: ["**/*.{ts,tsx,mts}"],
    extends: [tseslint.configs.disableTypeChecked],
  },
]);

export default fastConfig;
