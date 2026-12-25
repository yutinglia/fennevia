// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";

// The lifecycle harness supplies a fresh, marker-owned normal window. Observe
// Firefox's popup ownership and placement only. No preview content is read.
export async function runTabPreviewProbe(client) {
  const evidence = await client.execute(
    `
    return (async () => {
      const check = (ok, code) => {
        if (!ok) throw new Error("FENNEVIA_TAB_PREVIEW_" + code);
      };
      const root = document.documentElement;
      const healthy = () => root.hasAttribute("data-fennevia-active") &&
        root.hasAttribute("data-fennevia-healthy") && !root.hasAttribute("data-fennevia-failed");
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
      const left = document.getElementById("fennevia-shell-left-root");
      const panel = left?.querySelector('[data-fennevia-edge-panel="left"]');
      const popup = document.getElementById("tab-preview-panel");
      const parking = panel?.querySelector('button[data-fennevia-action="new-tab"]');
      check(!PrivateBrowsingUtils.isWindowPrivate(window) && healthy() &&
        gBrowser.openTabs.length === 1 && original === gBrowser.openTabs[0] &&
        !original.pinned && !original.group && !original.splitview && parking &&
        popup?.state === "closed" && typeof window.synthesizeMouseEvent === "function", "FIXTURE");
      // The stock preferences already permit previews. Never override a user's choice.
      check(Services.prefs.getBoolPref("browser.tabs.hoverPreview.enabled", false) &&
        Services.prefs.getBoolPref("browser.tabs.hoverPreview.showThumbnails", false) &&
        !Services.prefs.getBoolPref("ui.popup.disable_autohide", false), "PREFERENCES");
      const rows = () => panel.querySelectorAll('button[data-fennevia-tab][role="tab"]');
      const reveal = async () => {
        if (left.getAttribute("data-fennevia-visible") !== "true") {
          window.dispatchEvent(new KeyboardEvent("keydown", {
            key: "ArrowLeft", altKey: true, ctrlKey: true, shiftKey: true,
            bubbles: true, cancelable: true,
          }));
        }
        await until(() => Services.focus.activeWindow === window &&
          getComputedStyle(panel).opacity === "1" && !panel.closest("[inert]"), "REVEAL");
      };
      const hover = node => {
        const box = node.getBoundingClientRect();
        const x = box.left + box.width / 2, y = box.top + box.height / 2;
        check(node.contains(document.elementFromPoint(x, y)), "POINTER_TARGET");
        window.synthesizeMouseEvent("mousemove", x, y, { buttons: 0 }, { toWindow: true });
      };
      const closed = () => popup.state === "closed";
      const fixture = gBrowser.addTrustedTab("about:robots", {
        inBackground: true, skipAnimation: true,
      });
      let button;
      try {
        await until(() => gBrowser.selectedTab === original && gBrowser.openTabs[1] === fixture &&
          !fixture.hasAttribute("pending") && !fixture.hasAttribute("busy") &&
          fixture.isEmpty === false && rows().length === 2, "LOADED");
        await reveal();
        button = rows()[1];
        const anchored = () => gBrowser.selectedTab === original &&
          button.getAttribute("aria-selected") === "false" && popup.state === "open" &&
          popup === gBrowser.tabContainer.previewPanel?.tabPanel?.panelElement &&
          popup.anchorNode === button;
        hover(parking);
        hover(button);
        await until(anchored, "HOVER");
        hover(parking);
        await until(closed, "LEAVE");

        // Arrow navigation selects the destination. Request visible keyboard
        // focus directly so that the preview target stays in the background.
        button.focus({ preventScroll: true, focusVisible: true });
        await until(() => document.activeElement === button &&
          button.matches(":focus-visible") && anchored(), "KEYBOARD");
        const input = window.Cc["@mozilla.org/text-input-processor;1"]
          .createInstance(window.Ci.nsITextInputProcessor);
        check(input.beginInputTransactionForTests(window), "INPUT");
        const escape = new KeyboardEvent("", { key: "Escape", code: "Escape", keyCode: 27 });
        input.keydown(escape);
        input.keyup(escape);
        await until(() => closed() && gBrowser.selectedTab === original, "ESCAPE");

        await reveal();
        hover(parking);
        hover(button);
        await until(anchored, "REOPEN");
        gBrowser.removeTab(fixture, { animate: false, skipSessionStore: true });
        await until(() => closed() && !button.isConnected && rows().length === 1 &&
          gBrowser.selectedTab === original, "TAB_CLOSE");
      } finally {
        try {
          if (!closed() && (popup.anchorNode === button || popup.anchorNode === fixture)) {
            popup.hidePopup();
          }
        } finally {
          if (gBrowser.openTabs.includes(fixture)) {
            gBrowser.removeTab(fixture, { animate: false, skipSessionStore: true });
          }
        }
      }
      await until(() => closed() && gBrowser.openTabs.length === 1 &&
        gBrowser.selectedTab === original, "CLEANUP");
      return { hover: true, leave: true, keyboardFocus: true, escape: true, tabClose: true,
        restored: true, healthy: true };
    })();
    `,
    45_000,
  );
  assert.deepEqual(evidence, {
    hover: true,
    leave: true,
    keyboardFocus: true,
    escape: true,
    tabClose: true,
    restored: true,
    healthy: true,
  });
  return evidence;
}
