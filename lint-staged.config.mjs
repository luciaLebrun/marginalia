// A commit runs only the fast lint: no `next typegen`, no type-aware rules
// (eslint.fast.config.mjs). `pnpm lint`, `pnpm typecheck` and CI run the full
// set before anything reaches develop.
const config = {
  "*.{ts,tsx,mts,mjs,js}": (files) =>
    `eslint --config eslint.fast.config.mjs --fix --max-warnings 0 ${files.map((f) => JSON.stringify(f)).join(" ")}`,
};

export default config;
