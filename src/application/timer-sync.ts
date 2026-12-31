import type { App } from "obsidian";
import { restoreRecording, type Recording } from "../domain/activity-timer";

const TIMER_FILE = "ActivityTimer.json";
const LEGACY_FILE = "TaskTime Timer.json";
const closedKey = "tasktime:timer-closed:v1";
const ownerKey = "tasktime:timer-owner:v1";

interface SharedTimer {
  format: "tasktime-timer-v1";
  id: string;
  recording?: Recording;
  requestSave?: boolean;
  claim?: { token: string; until: number };
}

function parse(text: string): SharedTimer {
  const data = JSON.parse(text) as SharedTimer;
  if (data?.format !== "tasktime-timer-v1" || typeof data.id !== "string" || !data.id ||
      (data.recording !== undefined && !restoreRecording(data.recording)) ||
      (data.claim !== undefined && (!data.recording?.stopped || typeof data.claim?.token !== "string" ||
        !Number.isSafeInteger(data.claim.until))) ||
      (data.requestSave !== undefined && (typeof data.requestSave !== "boolean" || !data.recording?.stopped))) {
    throw new Error("Invalid shared timer. Check " + TIMER_FILE + " before continuing.");
  }
  return data;
}

// The start receipt authorizes unattended saves only. An explicit Done or
// Save on any device takes a short claim against the exact shared snapshot.
export class TimerSync {
  private text?: string;
  private claimToken?: string;
  private state?: SharedTimer;
  private readonly path: string;
  private checkedLegacy = false;

  constructor(private app: App, private readonly directory = app.vault.configDir + "/plugins/tasktime") {
    this.path = directory + "/" + TIMER_FILE;
  }

  get recording() { return this.state?.recording; }
  get requested() { return this.state?.requestSave; }
  private get local() {
    return this.app.loadLocalStorage(ownerKey) as (Recording & { id: string }) | null;
  }

  get owner() {
    const local = this.local;
    const r = this.recording;
    return !!r && !!local && local.id === this.state?.id && local.started === r.started &&
      local.day === r.day && local.name === r.name && local.event === r.event && local.start === r.start &&
      local.source === r.source && local.scheduled?.start === r.scheduled?.start &&
      local.scheduled?.duration === r.scheduled?.duration;
  }

  private async read() {
    // Plugin files are outside the indexed vault. Use the adapter on desktop and mobile.
    const { adapter } = this.app.vault;
    if (await adapter.exists(this.path)) {
      this.checkedLegacy = true;
      return adapter.read(this.path);
    }
    if (!this.checkedLegacy) {
      for (const legacy of [this.directory + "/" + LEGACY_FILE, LEGACY_FILE]) {
        if (!await adapter.exists(legacy)) continue;
        const text = await adapter.read(legacy);
        // Never move unrelated user files with the same name.
        try { parse(text); } catch { continue; }
        if (!await adapter.exists(this.path)) await adapter.rename(legacy, this.path);
        this.checkedLegacy = true;
        return adapter.read(this.path);
      }
      this.checkedLegacy = true;
    }
    return undefined;
  }

  async pull() {
    const text = await this.read();
    if (text === this.text && !(this.recording && this.state?.id === this.app.loadLocalStorage(closedKey))) return false;
    if (text === undefined && this.recording) throw new Error("Shared timer file missing. Check vault sync.");
    const incoming = text === undefined ? undefined : parse(text);
    if (incoming && !incoming.recording) this.markClosed(incoming.id);
    // A delayed copy of a finished session must not revive it.
    this.state = incoming?.recording && incoming.id === this.app.loadLocalStorage(closedKey)
      ? { format: "tasktime-timer-v1", id: incoming.id } : incoming;
    this.text = text;
    return true;
  }

  // Commit the receipt locally before trying to clear the shared file.
  // If cloud storage fails after the note write, a retry can only clear it.
  saved() {
    if (this.state) this.markClosed(this.state.id);
  }

  private markClosed(id: string) {
    this.app.saveLocalStorage(closedKey, id);
    if (this.local?.id === id) this.app.saveLocalStorage(ownerKey, null);
  }

  async check() {
    if (await this.read() !== this.text) throw new Error("Timer changed on another device. Refreshing…");
  }

  async claimSave() {
    const recording = this.recording;
    if (!recording?.stopped || this.state?.id === this.app.loadLocalStorage(closedKey)) {
      throw new Error("This timer is no longer available to save.");
    }
    const token = crypto.randomUUID();
    await this.write(recording, false, { token, until: Date.now() + 60000 });
    this.claimToken = token;
  }

  async releaseSave() {
    if (this.claimToken && this.state?.claim?.token === this.claimToken) await this.write(this.recording);
  }

  async write(recording?: Recording, requestSave = false, claim?: SharedTimer["claim"]) {
    const active = this.state?.claim;
    if (active && active.token !== this.claimToken && active.until > Date.now()) {
      throw new Error("Another device is saving this timer. Wait for sync or retry in a minute.");
    }
    const { adapter } = this.app.vault;
    const existing = this.recording;
    const id = existing ? this.state!.id : crypto.randomUUID();
    const next: SharedTimer = { format: "tasktime-timer-v1", id, recording, claim, requestSave: requestSave || undefined };
    const text = JSON.stringify(next);
    const stale = "Timer changed on another device. Refreshing…";
    if (!existing && recording) {
      await this.check();
      this.app.saveLocalStorage(ownerKey, { ...recording, id });
    }
    if (await adapter.exists(this.path)) {
      await adapter.process(this.path, latest => {
        if (latest !== this.text) throw new Error(stale);
        return text;
      });
    } else {
      if (this.text !== undefined) throw new Error(stale);
      await adapter.write(this.path, text);
    }
    this.text = text;
    this.state = next;
    this.claimToken = undefined;
    if (!recording) this.markClosed(id);
  }
}
