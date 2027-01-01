// macOS integration test. Only the temporary vault receives test notes and plugin settings.
import { ClassicLevel } from "classic-level";
import { Script } from "node:vm";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as wait } from "node:timers/promises";

const repo = fileURLToPath(new URL("../../", import.meta.url));
const code = readFileSync(new URL("phase3.cjs", import.meta.url), "utf8");
new Script(code, { filename: "phase3.cjs" });
const app = "/Applications/Obsidian.app/Contents/MacOS/Obsidian";
const journals = process.argv[2];
if (!journals || JSON.parse(readFileSync(join(journals, "manifest.json"))).id !== "journals") {
  throw Error("Pass the directory of your installed Journals plugin.");
}
const json = (path, value) => writeFileSync(path, JSON.stringify(value));
const journal = {
  name: "QA", write: { type: "day" }, timeline: {}, dateFormat: "YYYY-MM-DD", nameTemplate: "{{date}}", folder: "Journal",
  frontmatter: { dateField: "journal-date", startDateField: "journal-start-date", endDateField: "journal-end-date",
    noteletField: "journal-notelet", addStartDate: false, addEndDate: false },
  numbering: { enabled: false, sources: [] }, autoCreate: false, confirmCreation: false,
  templates: [], prompts: [], notelets: [], decorations: []
};

async function run(provider) {
  const dir = realpathSync(mkdtempSync("/private/tmp/tasktime-desktop."));
  const profile = join(dir, "profile"), vault = join(dir, "TestVault");
  const config = join(vault, ".obsidian"), plugins = join(config, "plugins"), qa = join(plugins, "qa");
  const report = join(dir, "report.json");
  for (const path of [profile, qa, join(vault, "Days"), join(vault, "Journal"), join(vault, "Weekly")]) mkdirSync(path, { recursive: true });
  for (const [id, source] of [["tasktime", repo], ["journals", journals]]) {
    mkdirSync(join(plugins, id));
    for (const file of ["main.js", "manifest.json", "styles.css"]) copyFileSync(join(source, file), join(plugins, id, file));
  }
  const id = randomBytes(8).toString("hex");
  json(join(profile, "obsidian.json"), { vaults: { [id]: { path: vault, ts: Date.now(), open: true } } });
  json(join(config, "core-plugins.json"), ["file-explorer", "daily-notes"]);
  json(join(config, "daily-notes.json"), { folder: "Days", format: "YYYY-MM-DD" });
  json(join(config, "community-plugins.json"), ["journals", "tasktime", "qa"]);
  json(join(plugins, "journals/data.json"), { version: 5, journals: { QA: journal,
    QAWeek: { ...journal, name: "QAWeek", write: { type: "week" }, folder: "Weekly" } } });
  json(join(plugins, "tasktime/data.json"), { repeatsEnabled: true, repeatNotePath: "Rules.md", noteSource: provider, journalName: "QA" });
  json(join(qa, "manifest.json"), { id: "qa", name: "TaskTime QA", version: "1.0.0", minAppVersion: "1.13.4",
    description: "Isolated desktop test", author: "Local", isDesktopOnly: true });
  // Optional local themes are loaded only inside the disposable test vault.
  const themes = process.argv.slice(3).map((source, i) => {
    const path = join(dir, "theme-" + i + ".css");
    copyFileSync(join(source, "theme.css"), path);
    return { path, name: JSON.parse(readFileSync(join(source, "manifest.json"), "utf8")).name };
  });
  writeFileSync(join(qa, "main.js"), "const fixture = " + JSON.stringify({ vault, provider, report, themes }) + ";\n" + code);
  writeFileSync(join(vault, "Rules.md"), [
    "```tasktime-repeat", "id: meet", "start: 2035-01-01", "frequency: daily", "count: 10",
    "skipped: 2035-01-03", "", "- [ ] 08:00 - 08:30 Review", "  - [ ] Read", "```"
  ].join("\n"));
  // Pre-authorize only this generated vault in its own brand-new Electron profile.
  // Chromium prefixes Latin-1 storage keys and values with byte 1.
  const storage = new ClassicLevel(join(profile, "Local Storage", "leveldb"), { errorIfExists: true });
  try {
    await storage.batch([
      { type: "put", key: "VERSION", value: "1" },
      { type: "put", key: "_app://obsidian.md\x00\x01enable-plugin-" + id, value: "\x01true" },
    ]);
  } finally { await storage.close(); }
  for (const restart of [false, true]) {
    if (restart) {
      rmSync(report);
      writeFileSync(join(dir, "restart"), "");
    }
    const completed = await launch(dir, profile, report, provider, restart, true);
    if (!completed) {
      // Only retry a launch which never entered the test plugin. Never replay a partial test.
      if (existsSync(report)) throw Error("Late test report. Inspect " + dir);
      console.log("No startup signal. Retrying the same isolated profile once.");
      await launch(dir, profile, report, provider, restart, false);
    }
  }
  rmSync(dir, { recursive: true });
}

async function launch(dir, profile, report, provider, restart, retryable) {
  console.log(provider, restart ? "restart" : "first launch", dir);
  const child = spawn(app, ["--user-data-dir=" + profile, "--disable-background-networking", "--enable-logging=stderr",
    "--disable-background-timer-throttling", "--disable-renderer-backgrounding"], { cwd: dir, stdio: "ignore" });
  const exited = new Promise(resolve => child.once("exit", resolve));
  try {
    let progress = "";
    for (let i = 0; i < 960; i++) {
      if (i === 60 && !progress) console.log("Waiting for the test plugin. Check TestVault for a startup prompt.");
      if (child.exitCode !== null || child.signalCode) throw Error("Obsidian exited before the report.");
      if (existsSync(report)) {
        const result = JSON.parse(readFileSync(report, "utf8"));
        if (result.error) throw Error(JSON.stringify(result));
        if (result.stage !== progress) console.log(progress = result.stage);
        if (result.done) { console.log(JSON.stringify(result)); return true; }
      } else if (retryable && i >= 100) return false;
      await wait(250);
    }
    throw Error("Timed out at " + (progress || "plugin startup") + ". Inspect the isolated profile at " + dir);
  } finally {
    if (child.exitCode === null) child.kill("SIGTERM");
    await Promise.race([exited, wait(5000, undefined, { ref: false })]);
    if (child.exitCode === null && !child.signalCode) throw Error("Test profile did not exit. Inspect " + dir);
  }
}

for (const provider of ["daily", "journals"]) await run(provider);
