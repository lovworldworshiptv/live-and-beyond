import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

function remote() {
  const handlers: Record<string, any> = {};
  const elements: any[] = [];
  const window: any = {};
  const stage = { querySelectorAll: () => elements };
  const document = {
    body: { contains: () => true }, activeElement: null,
    getElementById: () => stage,
    addEventListener: (name: string, handler: any) => { handlers[name] = handler; },
    dispatchEvent: () => {},
  };
  runInNewContext(readFileSync("public/tv/js/nav.js", "utf8"), {
    window, document, getComputedStyle: () => ({ position: "static" }),
    CustomEvent: class { constructor(public type: string, public detail: unknown) {} },
  });
  const element = (visible: boolean, autofocus = false) => {
    const node = {
      isConnected: true, offsetParent: visible ? {} : null,
      getBoundingClientRect: () => ({ width: 68, height: 68 }),
      classList: { contains: (name: string) => autofocus && name === "autofocus", add: () => {}, remove: () => {} },
      closest: () => null, onselect: vi.fn(),
    };
    elements.push(node); return node;
  };
  const press = (key: string, keyCode = 0) => handlers["keydown"]({ key, keyCode, preventDefault: vi.fn() });
  return { nav: window.Nav, element, press, stage };
}

describe("TV remote controls", () => {
  it("never chooses a hidden command as the initial focus", () => {
    const r = remote(); r.element(false, true); const visible = r.element(true);
    expect(r.nav.defaultFocus()).toBe(visible);
    r.nav.focus(visible); r.nav.focus(r.element(false));
    expect(r.nav.current()).toBe(visible);
  });
  it("OK activates the selected command and Back returns through the app handler", () => {
    const r = remote(), command = r.element(true);
    r.nav.focus(command); r.press("Enter"); expect(command.onselect).toHaveBeenCalledOnce();
    r.nav.onBack = vi.fn(); r.press("Backspace", 8); expect(r.nav.onBack).toHaveBeenCalledOnce();
  });
  it("recognizes both remote media names and hardware play/pause codes", () => {
    const r = remote(); r.nav.globalKey = vi.fn(() => true);
    r.press("MediaPlayPause"); r.press("", 179); r.press("", 415);
    expect(r.nav.globalKey.mock.calls.map((call: any[]) => call[0])).toEqual(["playpause", "playpause", "play"]);
  });
});
