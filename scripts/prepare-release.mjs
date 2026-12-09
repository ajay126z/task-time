import assert from "node:assert/strict";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const read = name => readFile(new URL(name, root), "utf8");
const json = async name => JSON.parse(await read(name));
const manifest = await json("manifest.json");
const pkg = await json("package.json");
const lock = await json("package-lock.json");
const versions = await json("versions.json");
assert.match(manifest.version, /^\d+\.\d+\.\d+$/);
assert.equal(manifest.id, "tasktime");
assert.equal(manifest.name, "TaskTime");
assert.equal(typeof manifest.isDesktopOnly, "boolean");
assert.ok(manifest.author.trim());
assert.ok(manifest.description.length <= 250 && manifest.description.endsWith("."));
assert.equal(pkg.version, manifest.version);
assert.equal(lock.version, manifest.version);
assert.equal(lock.packages[""].version, manifest.version);
assert.equal(versions[manifest.version], manifest.minAppVersion);
assert.equal(pkg.license, "MIT");
const bundle = await read("main.js");
for (const name of ["LICENSE", "THIRD_PARTY_LICENSES.md"]) {
  assert.ok(bundle.includes((await read(name)).trim()), `${name} must be embedded in main.js`);
}
assert.ok((await read("THIRD_PARTY_LICENSES.md")).includes((await read("node_modules/obsidian-daily-notes-interface/LICENSE")).trim()));
assert.ok(!bundle.includes("sourceMappingURL="), "Release must use the production build");
const files = ["main.js", "manifest.json", "styles.css", "LICENSE", "THIRD_PARTY_LICENSES.md"];
const destination = new URL(`dist/${manifest.version}/`, root);
await mkdir(destination, { recursive: true });
const sums = [];
for (const file of files) {
  const source = new URL(file, root);
  await copyFile(source, new URL(file, destination));
  sums.push(`${createHash("sha256").update(await readFile(source)).digest("hex")}  ${file}`);
}
await writeFile(new URL("SHA256SUMS.txt", destination), sums.join("\n") + "\n");
console.log(`Release assets ready: ${fileURLToPath(destination)}`);
