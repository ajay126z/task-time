// Loaded as a local test plugin by run.mjs. The runner injects the exact temporary vault path.
const { Plugin, Modal, apiVersion, moment } = require("obsidian");
const fs = require("fs");
const assert = require("node:assert/strict");
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(test) {
  for (let i = 0; i < 150; i++) {
    if (await test()) return;
    await wait(80);
  }
  throw Error("Timed out waiting for " + test);
}

module.exports = class DesktopQA extends Plugin {
  onload() {
    if (this.app.vault.adapter.getBasePath() !== fixture.vault) return;
    const result = { apiVersion, provider: fixture.provider, passed: [] };
    const report = stage => {
      result.stage = stage;
      fs.writeFileSync(fixture.report + ".tmp", JSON.stringify(result));
      fs.renameSync(fixture.report + ".tmp", fixture.report);
    };
    report("Loaded");
    this.app.workspace.onLayoutReady(() => {
      void this.test(result, report).then(() => { result.done = true; report("Passed"); })
        .catch(error => { result.error = error.stack; report(result.stage); });
    });
  }

  async test(result, report) {
    const app = this.app, vault = app.vault, plugins = app.plugins.plugins;
    const t = plugins.tasktime, journal = fixture.provider === "journals";
    const folder = journal ? "Journal" : "Days";
    const files = () => vault.getMarkdownFiles().map(f => f.path).sort();
    const read = name => vault.read(vault.getFileByPath(name));
    const pass = label => result.passed.push(label);
    report("Waiting for providers");
    await until(() => t?.data?.noteSource === fixture.provider && plugins.journals?.api);
    result.journals = plugins.journals.manifest.version;
    await until(async () => (await plugins.journals.api.listJournals({ writeType: "day" })).some(j => j.name === "QA"));
    const dates = Array.from({ length: 11 }, (_, i) => "2035-01-" + String(i + 1).padStart(2, "0"));
    const day = n => dates[n - 1], plan = n => t.getPlan(day(n));
    const target = folder + "/" + day(6) + ".md";
    if (fs.existsSync(require("path").join(fixture.vault, "..", "restart"))) {
      report("Verifying persisted state after desktop restart");
      const before = files();
      await t.syncDays(dates);
      assert.deepEqual(dates.map(d => t.getPlan(d).length), [1,1,1,0,1,2,0,1,0,0,0]);
      assert.equal(plan(3)[0].name, "Updated");
      assert.equal(plan(6)[1].name, "Exception");
      assert.equal(plan(6)[1].done, true);
      assert.deepEqual(files(), before);
      pass("Saved exception, restored skip, stop and history survive app restart");
      return;
    }
    let modal;
    const open = Modal.prototype.open;
    Modal.prototype.open = function(...args) { modal = this; return open.apply(this, args); };
    const button = text => [...modal.contentEl.querySelectorAll("button")].find(b => b.textContent === text);
    const click = async label => { await until(() => modal && button(label)); button(label).click(); };
    const input = (selector, value) => {
      const el = modal.contentEl.querySelector(selector);
      el.value = value;
      for (const name of ["input", "change"]) el.dispatchEvent(new Event(name, { bubbles: true }));
    };
    const manager = async () => {
      const previous = modal;
      assert.ok(app.commands.executeCommandById("tasktime:manage-repeats"));
      await until(() => modal !== previous && button("Edit from here"));
    };
    const expand = async label => {
      modal.contentEl.querySelector("details").open = true;
      await until(() => button(label));
    };
    try {
      report("Checking calendar and note creation");
      await t.openInMainPane();
      const view = app.workspace.getLeavesOfType("tasktime-view")[0].view;
      for (const mode of ["day-vertical", "week-vertical", "month"]) {
        view.showPlanner(mode);
        view.selectDate(day(1));
        await t.syncDays(dates);
        view.refresh();
        assert.ok(view.contentEl.querySelector(".is-projected"), mode);
      }
      assert.deepEqual(files(), ["Rules.md"]);
      pass("Day, Week and Month browsing creates no notes");
      const move = () => t.saveActivityEdit(day(4), day(6), { ...plan(4)[0], name: "Moved", start: 660, done: true });
      let saving = move();
      await click("Cancel");
      assert.equal(await saving, false);
      assert.deepEqual(files(), ["Rules.md"]);
      saving = move();
      await click("Create note and continue");
      assert.ok(await saving);
      await until(() => files().includes(target));
      const saved = await read(target);
      assert.match(saved, /\[x\].*Moved.*meet;date=2035-01-04/);
      assert.ok(saved.includes("- [ ] Read"));
      pass("Canceled and confirmed move via " + folder);
      report("Editing this and following");
      await manager();
      input("input[type=date]", day(2));
      await click("Edit from here");
      await until(() => button("Update series"));
      assert.ok(modal.contentEl.textContent.includes("1 saved and 1 skipped"));
      input('input[placeholder="Deep work"]', "Updated");
      input("input[type=time]", "09:30");
      await click("Update series");
      await until(async () => (await read("Rules.md")).includes("previous: meet"));
      await t.syncDays(dates);
      assert.equal(plan(1)[0].name, "Review");
      assert.equal(plan(2)[0].start, 570);
      assert.equal(plan(3).length + plan(4).length + plan(11).length, 0);
      assert.equal(plan(10).length, 1);
      assert.deepEqual(plan(6).map(x => x.name), ["Updated", "Moved"]);
      assert.equal(await read(target), saved);
      pass("Split preserves count, history and exceptions");
      report("Restoring skipped date");
      await manager();
      await expand("Restore");
      assert.ok(modal.contentEl.textContent.includes("Moved to " + day(6)));
      await click("Restore");
      await until(() => plan(3)[0]?.name === "Updated" && button("Edit from here"));
      assert.deepEqual(files(), ["Rules.md", target].sort());
      pass("Restore inherited skip without note creation");
      report("Editing saved exception");
      await expand("Edit entry");
      await click("Edit entry");
      await until(() => button("Save"));
      input('input[placeholder="Deep work"]', "Exception");
      await click("Save");
      await until(async () => (await read(target)).includes("Exception"));
      assert.match(await read(target), /\[x\].*Exception.*meet;date=2035-01-04/);
      assert.equal(plan(5)[0].name, "Updated");
      pass("Edit moved exception independently");
      report("Skipping and stopping");
      await manager();
      input("input[type=date]", day(7));
      await click("Skip");
      await until(() => !plan(7).length && button("Edit from here"));
      input("input[type=date]", day(9));
      await click("Stop…");
      await click("Stop repeating");
      await until(() => !plan(9).length && modal.contentEl.querySelector("details"));
      modal.close();
      t.resetNoteCache();
      await t.syncDays(dates);
      assert.deepEqual(dates.map(d => t.getPlan(d).length), [1,1,1,0,1,2,0,1,0,0,0]);
      pass("Skip, stop and rebuild from Markdown");
      report("Checking month ends and today's batch");
      const today = moment().format("YYYY-MM-DD");
      const rules = vault.getFileByPath("Rules.md");
      const block = (id, start, template, cadence = "frequency: daily") =>
        ["", "```tasktime-repeat", "id: " + id, "start: " + start, cadence, "", template, "```", ""].join("\n");
      await vault.process(rules, text => text +
        block("end", "2036-01-31", "- 10:00 - 11:00 Close", "frequency: monthly\nmonthly: last\ncount: 3") +
        block("today", today, "- [ ] Ready", "frequency: daily\ncount: 1") +
        block("a", today, "- 12:00 - 13:00 A", "frequency: daily\ncount: 1") +
        block("b", today, "- 12:30 - 13:30 B", "frequency: daily\ncount: 1"));
      await t.syncDays(["2036-02-29", "2036-03-31", "2036-04-30", today]);
      assert.deepEqual(["2036-02-29", "2036-03-31", "2036-04-30"].map(d => t.getPlan(d).length), [1,1,0]);
      assert.ok(app.commands.executeCommandById("tasktime:add-todays-repeats"));
      await click("Add 1");
      await click("Create note and continue");
      const daily = folder + "/" + today + ".md";
      await until(async () => files().includes(daily) && (await read(daily)).includes("repeat=today;"));
      await t.syncDay(today);
      assert.equal((await read(daily)).match(/tasktime:repeat=/g).length, 1);
      assert.deepEqual(files(), ["Rules.md", target, daily].sort());
      assert.ok(!(await read("Rules.md")).includes("pending:"));
      report("Creating a repeat template without saving any occurrence");
      const before = files();
      assert.ok(app.commands.executeCommandById("tasktime:create-repeat-rule"));
      await until(() => button("Create rule"));
      input('input[placeholder="Team meeting"]', "Team meeting");
      input('input[type=date]', "2038-01-04");
      await click("WE");
      await click("FR");
      await click("+ Bullet");
      input(".tasktime-nested-text", "Review agenda");
      const dialog = modal;
      await vault.process(rules, text => text + "\nEdit while creating a rule\n");
      await click("Create rule");
      await until(() => !dialog.contentEl.isConnected);
      assert.ok((await read("Rules.md")).includes("Edit while creating a rule"));
      await until(async () => (await read("Rules.md")).includes("id: team-meeting"));
      assert.ok((await read("Rules.md")).includes("days: MO,WE,FR\n\n- 09:00 - 09:30 Team meeting\n  - Review agenda"));
      assert.deepEqual(files(), before);
      pass("Create repeat rule command writes only the requested Markdown block");
      report("Checking repeat metadata in Live Preview");
      const original = await read(target);
      assert.ok(original.includes("<!-- tasktime:repeat="));
      const leaf = app.workspace.getLeaf("tab");
      await leaf.openFile(vault.getFileByPath(target), { state: { mode: "source", source: false } });
      const visible = () => leaf.view.containerEl.querySelector(".cm-content")?.textContent ?? "";
      await until(() => visible().includes("Exception"));
      assert.equal(t.data.hideRepeatMetadata, true);
      assert.ok(!visible().includes("tasktime:repeat="));
      assert.equal(leaf.view.editor.getValue(), original);
      t.data.hideRepeatMetadata = false;
      t.updateRepeatPreview();
      await until(() => visible().includes("tasktime:repeat="));
      t.data.hideRepeatMetadata = true;
      t.updateRepeatPreview();
      await until(() => visible().includes("Exception") && !visible().includes("tasktime:repeat="));
      assert.equal(await read(target), original);
      leaf.detach();
      pass("Live Preview toggles repeat markers without changing Markdown");
      result.files = files();
      pass("Leap month end and conflict-filtered today command");
    } catch (error) {
      result.modal = modal?.contentEl.textContent.slice(0, 500);
      throw error;
    } finally { Modal.prototype.open = open; }
  }
};
