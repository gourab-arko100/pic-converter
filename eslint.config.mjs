import tseslint from "typescript-eslint";
export default [
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "test-results/**",
      "playwright-report/**",
      "next-env.d.ts",
      "public/sw-release.js",
    ],
  },
  ...tseslint.configs.recommended,
  {
    files: ["**/*.{js,mjs}"],
    rules: { "no-unreachable": "error", "no-dupe-keys": "error" },
  },
];
