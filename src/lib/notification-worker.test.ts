import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

function worker(windows: unknown[] = []) {
  let click: (event: unknown) => void = () => {};
  const openWindow = vi.fn().mockResolvedValue(null);
  runInNewContext(readFileSync("public/firebase-messaging-sw.js", "utf8"), {
    URL, Object,
    self: {
      location: new URL("https://lettflix.com/firebase-messaging-sw.js"),
      addEventListener: (_: string, handler: typeof click) => { click = handler; },
      clients: { matchAll: vi.fn().mockResolvedValue(windows), openWindow },
    },
    importScripts: vi.fn(),
    firebase: { initializeApp: vi.fn(), messaging: vi.fn() },
  });
  async function tap(path: string) {
    let pending = Promise.resolve();
    const stop = vi.fn();
    click({
      notification: { data: { FCM_MSG: { data: { path } } }, close: vi.fn() },
      stopImmediatePropagation: stop,
      waitUntil: (promise: Promise<void>) => { pending = promise; },
    });
    await pending;
    return stop;
  }
  return { tap, openWindow };
}

describe("phone web notification taps", () => {
  it("reuses the open Lettflix app window instead of opening another browser", async () => {
    const focus = vi.fn().mockResolvedValue(null);
    const navigate = vi.fn().mockResolvedValue({ focus });
    const w = worker([{ url: "https://lettflix.com/", focused: true, navigate }]);
    await w.tap("https://www.lettflix.com/channels/lettflix-movies#watch");
    expect(navigate).toHaveBeenCalledWith("https://lettflix.com/channels/lettflix-movies#watch");
    expect(focus).toHaveBeenCalledOnce();
    expect(w.openWindow).not.toHaveBeenCalled();
  });
  it("opens the exact channel when no app window is running", async () => {
    const w = worker();
    await w.tap("/channels/lettflix-movies#schedule");
    expect(w.openWindow).toHaveBeenCalledWith("https://lettflix.com/channels/lettflix-movies#schedule");
  });
  it("never hijacks notifications with unsafe or untrusted destinations", async () => {
    const w = worker();
    for (const path of ["javascript:alert(1)", "https://evil.example/", "//evil.example/", "/\\evil.example/"]) {
      expect(await w.tap(path)).not.toHaveBeenCalled();
    }
    expect(w.openWindow).not.toHaveBeenCalled();
  });
});