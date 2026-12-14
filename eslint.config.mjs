import { defineConfig, globalIgnores } from "eslint/config";
import obsidianmd from "eslint-plugin-obsidianmd";

export default defineConfig([
  globalIgnores(["node_modules", "dist", "main.js", "esbuild.config.mjs", "scripts/**", "tests/**", "vitest.config.mts"]),
  ...obsidianmd.configs.recommended,
  { files: ["src/**/*.ts"], rules: { "@typescript-eslint/no-misused-promises": "error" } },
  { languageOptions: { parserOptions: { projectService: { allowDefaultProject: ["eslint.config.mjs"] } } } },
]);
