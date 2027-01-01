import esbuild from "esbuild";
import { readFileSync } from "node:fs";
import process from "process";
import { builtinModules as builtins } from "node:module";

const prod = process.argv[2] === "production";

const context = await esbuild.context({
  entryPoints: ["src/main.ts"],
  banner: { js: `/*!\n${["LICENSE", "THIRD_PARTY_LICENSES.md"].map(name => readFileSync(new URL(`./${name}`, import.meta.url), "utf8")).join("\n")}\n*/` },
  bundle: true,
  external: ["obsidian", "electron", "@codemirror/*", "@lezer/*", ...builtins],
  format: "cjs",
  target: "es2018",
  logLevel: "info",
  sourcemap: prod ? false : "inline",
  treeShaking: true,
  metafile: true,
  outfile: "main.js",
});

if (prod) {
  const result = await context.rebuild();
  await context.dispose();
  const bundledDependencies = Object.keys(result.metafile.inputs).filter(path => path.includes("node_modules/"));
  if (bundledDependencies.some(path => path !== "node_modules/obsidian-daily-notes-interface/dist/index.mjs")) {
    throw new Error(`Review third-party notices for changed bundle inputs: ${bundledDependencies.join(", ")}`);
  }
  const externalImports = Object.values(result.metafile.outputs).flatMap(output => output.imports).filter(item => item.external);
  if (externalImports.some(item => item.path !== "obsidian" && item.path !== "@codemirror/view")) {
    throw new Error("The mobile-compatible bundle must not require Node/Electron or packages outside the Obsidian host API.");
  }
} else {
  await context.watch();
}
