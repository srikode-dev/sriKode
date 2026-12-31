import js from "@eslint/js";
import globals from "globals";

// Lint for the API (run: pnpm lint). Catches typos, unused code and undefined names.
export default [
  { ignores: ["node_modules/**", "logs/**", "src/logs/**", "coverage/**"] },
  js.configs.recommended,
  {
    files: ["**/*.js", "**/*.mjs"],
    languageOptions: { ecmaVersion: "latest", sourceType: "module", globals: { ...globals.node } },
    rules: {
      "no-unused-vars": ["warn", { args: "none", caughtErrors: "none", ignoreRestSiblings: true }],
      "no-empty": ["warn", { allowEmptyCatch: true }],
    },
  },
];
