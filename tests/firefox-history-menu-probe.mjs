// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";

// The lifecycle harness provides a fresh normal window in its marker-owned
// profile. Only boolean results leave the chrome sandbox.
export async function runHistoryMenuProbe(client) {
  const evidence = await client.execute(
    `
    return (async () => {
      const check = (ok, code) => {
        if (!ok) throw new Error("FENNEVIA_HISTORY_MENU_" + code);
      };
      const root = document.documentElement;
      const healthy = () => root.hasAttribute("data-fennevia-active") &&
        root.hasAttribute("data-fennevia-healthy") &&
        !root.hasAttribute("data-fennevia-failed") &&
        root.getAttribute("data-fennevia-state") === "active";
      const until = async (test, code) => {
        const deadline = Date.now() + 5000;
        for (;;) {
          check(healthy(), "HEALTH");
          if (test()) return;
          check(Date.now() < deadline, code);
          await new Promise(resolve => window.setTimeout(resolve, 20));
        }
      };
      const { PrivateBrowsingUtils } = ChromeUtils.importESModule(
        "resource://gre/modules/PrivateBrowsingUtils.sys.mjs"
      );
      const original = gBrowser.selectedTab;
      check(!PrivateBrowsingUtils.isWindowPrivate(window) && healthy() &&
        gBrowser.openTabs.length === 1 && gBrowser.openTabs[0] === original &&
        !original.pinned && !original.group && !original.splitview, "FIXTURE");
      const top = document.getElementById("fennevia-shell-top-root");
      const panel = top?.querySelector('[data-fennevia-edge-panel="top"]');
      const back = panel?.querySelector('button[data-fennevia-action="back"]');
      const forward = panel?.querySelector('button[data-fennevia-action="forward"]');
      const menu = document.getElementById("backForwardMenu");
      const edgeMenu = () => top.querySelector('[data-fennevia-edge-context-menu]');
      check(back && forward && menu?.state === "closed" && !edgeMenu() &&
        typeof window.synthesizeMouseEvent === "function", "CONTROLS");

      const fixture = gBrowser.addTrustedTab("about:mozilla", { skipAnimation: true });
      const ready = () => gBrowser.selectedTab === fixture && fixture.isEmpty === false &&
        !fixture.hasAttribute("busy");
      const exercise = async (button, code) => {
        if (top.getAttribute("data-fennevia-visible") !== "true") {
          window.dispatchEvent(new KeyboardEvent("keydown", {
            key: "ArrowUp", altKey: true, ctrlKey: true, shiftKey: true,
            bubbles: true, cancelable: true,
          }));
        }
        await until(() => ready() && !button.disabled && !button.closest("[inert]") &&
          getComputedStyle(panel).opacity === "1", code + "_VISIBLE");
        button.focus({ preventScroll: true });
        const rect = button.getBoundingClientRect();
        const x = rect.left + rect.width / 2;
        const y = rect.top + rect.height / 2;
        check(button.contains(document.elementFromPoint(x, y)) &&
          menu.state === "closed" && !edgeMenu(), code + "_TARGET");
        // Firefox 162 Window.webidl and nsContentUtils::SynthesizeMouseEvent
        // dispatch a trusted secondary-button context event in this window.
        window.synthesizeMouseEvent("contextmenu", x, y, { button: 2 }, { toWindow: true });
        await until(() => menu.state === "open" && !!menu.querySelector("menuitem"),
          code + "_OPEN");
        check(ready() && !edgeMenu() && getComputedStyle(panel).opacity === "1",
          code + "_OWNER");
        menu.hidePopup();
        await until(() => menu.state === "closed" && !edgeMenu(), code + "_CLOSE");
      };
      try {
        gBrowser.selectedTab = fixture;
        await until(() => ready() && back.disabled && forward.disabled, "FIRST_PAGE");
        fixture.linkedBrowser.fixupAndLoadURIString("about:robots", {
          triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
        });
        await until(() => ready() && !back.disabled && forward.disabled, "SECOND_PAGE");
        await exercise(back, "BACK");
        back.click();
        await until(() => ready() && !forward.disabled, "RETURN");
        await exercise(forward, "FORWARD");
      } finally {
        try {
          if (menu.state !== "closed") menu.hidePopup();
          if (edgeMenu()) {
            edgeMenu().dispatchEvent(new KeyboardEvent("keydown", {
              key: "Escape", bubbles: true, cancelable: true,
            }));
          }
        } finally {
          if (gBrowser.openTabs.includes(original)) gBrowser.selectedTab = original;
          if (gBrowser.openTabs.includes(fixture)) {
            gBrowser.removeTab(fixture, { animate: false, skipSessionStore: true });
          }
        }
      }
      await until(() => gBrowser.openTabs.length === 1 && gBrowser.selectedTab === original &&
        menu.state === "closed" && !edgeMenu(), "CLEANUP");
      return { back: true, forward: true, restored: true, healthy: true };
    })();
    `,
    45_000,
  );
  assert.deepEqual(evidence, {
    back: true,
    forward: true,
    restored: true,
    healthy: true,
  });
  return evidence;
}
