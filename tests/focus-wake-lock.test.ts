import { expect, it, vi } from "vitest";
import { keepFocusAwake, type ScreenState } from "../src/ui/focus-wake-lock";

function sentinel() {
  const lock = Object.assign(new EventTarget(), { released: false, release: vi.fn(async () => {
    lock.released = true;
    lock.dispatchEvent(new Event("release"));
  }) });
  return lock;
}

function session(request?: () => Promise<ReturnType<typeof sentinel>>) {
  const doc = Object.assign(new EventTarget(), {
    hidden: false, defaultView: { navigator: { wakeLock: request && { request } } },
  });
  const changes: ScreenState[] = [];
  const control = keepFocusAwake(doc as unknown as Document, value => changes.push(value));
  return { ...control, state: () => changes.at(-1), visibility(hidden: boolean) {
    doc.hidden = hidden;
    doc.dispatchEvent(new Event("visibilitychange"));
  } };
}

it("releases on hide and close and requests a fresh lock on return", async () => {
  const first = sentinel(), second = sentinel();
  const request = vi.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(second);
  const focus = session(request);
  expect(request).toHaveBeenCalledWith("screen");
  await Promise.resolve();
  expect(focus.state()).toBe("awake");
  focus.visibility(true);
  expect(first.release).toHaveBeenCalledOnce();
  focus.visibility(false);
  await Promise.resolve();
  expect(focus.state()).toBe("awake");
  focus.dispose();
  focus.visibility(false);
  expect(second.release).toHaveBeenCalledOnce();
  expect(request).toHaveBeenCalledTimes(2);
});

it("honors Allow sleep across app switches and permits a manual retry", async () => {
  const lock = sentinel();
  const request = vi.fn().mockResolvedValueOnce(lock).mockResolvedValueOnce(sentinel());
  const focus = session(request);
  await Promise.resolve();
  focus.setEnabled(false);
  focus.visibility(true);
  focus.visibility(false);
  expect(focus.state()).toBe("off");
  expect(request).toHaveBeenCalledOnce();
  focus.setEnabled(true);
  await Promise.resolve();
  expect(focus.state()).toBe("awake");
  focus.dispose();
});

it("releases late responses without disturbing the newer visible session", async () => {
  const old = sentinel(), current = sentinel();
  let resolve!: (lock: typeof old) => void;
  const pending = new Promise<typeof old>(accept => { resolve = accept; });
  const focus = session(vi.fn().mockReturnValueOnce(pending).mockResolvedValueOnce(current));
  focus.visibility(true);
  focus.visibility(false);
  resolve(old);
  await Promise.resolve();
  expect(old.release).toHaveBeenCalledOnce();
  expect(current.release).not.toHaveBeenCalled();
  expect(focus.state()).toBe("awake");
  focus.dispose();
});

it("releases a request that resolves after Focus closes", async () => {
  const lock = sentinel();
  const focus = session(async () => lock);
  focus.dispose();
  await Promise.resolve();
  expect(lock.release).toHaveBeenCalledOnce();
  expect(focus.state()).toBe("off");
});

it("handles unavailable APIs, denial and OS revocation without repeated requests", async () => {
  const missing = session();
  expect(missing.state()).toBe("unsupported");
  missing.dispose();
  const lock = sentinel();
  const request = vi.fn().mockRejectedValueOnce(new Error("denied")).mockResolvedValueOnce(lock);
  const focus = session(request);
  await Promise.resolve();
  await Promise.resolve();
  expect(focus.state()).toBe("released");
  focus.setEnabled(true);
  await Promise.resolve();
  expect(focus.state()).toBe("awake");
  await lock.release();
  expect(focus.state()).toBe("released");
  expect(request).toHaveBeenCalledTimes(2);
  focus.dispose();
});
