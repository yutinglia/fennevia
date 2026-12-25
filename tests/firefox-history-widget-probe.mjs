// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";

// Only the marked, fresh lifecycle fixture may run this. Firefox owns the
// History list. Never inspect its entries, titles or the native row's text.
export async function runHistoryWidgetProbe(client) {
  const evidence = await client.execute(
    `
    return (async () => {
      const { PrivateBrowsingUtils } = ChromeUtils.importESModule(
        "resource://gre/modules/PrivateBrowsingUtils.sys.mjs"
      );
      const { SessionStore } = ChromeUtils.importESModule(
        "moz-src:///browser/components/sessionstore/SessionStore.sys.mjs"
      );
      const { TabStateFlusher } = ChromeUtils.importESModule(
        "moz-src:///browser/components/sessionstore/TabStateFlusher.sys.mjs"
      );
      const check = (ok, phase) => {
        if (!ok) throw new Error("FENNEVIA_HISTORY_WIDGET_" + phase);
      };
      const wait = async (test, phase) => {
        const end = Date.now() + 5000;
        while (!test()) {
          check(Date.now() < end, phase);
          await new Promise(resolve => window.setTimeout(resolve, 20));
        }
      };
      const root = document.documentElement;
      const healthy = () => root.hasAttribute("data-fennevia-healthy") &&
        root.hasAttribute("data-fennevia-active") && !root.hasAttribute("data-fennevia-failed");
      const original = gBrowser.selectedTab;
      const frame = document.getElementById("fennevia-shell-frame-host");
      const top = frame?.querySelector('[data-fennevia-edge-panel="top"]');
      const pref = "fennevia.customize.layout";
      const id = "history-panelmenu";
      const placement = () => window.CustomizableUI.getPlacementOfWidget(id);
      const previous = placement();
      const customizing = () => frame.hasAttribute("data-fennevia-customize-active");
      await SessionStore.promiseAllWindowsRestored;
      check(healthy() && top && !customizing() && !PrivateBrowsingUtils.isWindowPrivate(window) &&
        !Services.prefs.prefHasUserValue(pref) && gBrowser.openTabs.length === 1 &&
        gBrowser.openTabs[0] === original && !original.pinned && !original.group &&
        !original.splitview && SessionStore.getClosedTabCount() === 0, "FIXTURE");
      const [message] = await document.l10n.formatMessages([
        { id: "toolbar-button-history", args: { shortcut: "" } }
      ]);
      const label = message?.attributes?.find(a => a.name === "label")?.value;
      check(label, "LABEL");
      const tile = () => Array.from(frame.querySelectorAll(
        '[data-fennevia-customize-kind="built-in"] button[data-fennevia-customize-add]'
      )).find(node => node.title === label);
      const button = () => Array.from(top.querySelectorAll(
        'button[data-fennevia-toolbar-widget-kind="built-in"]'
      )).find(node => node.getAttribute("aria-label") === label);
      const history = () => document.getElementById("PanelUI-history");
      const fixtureReady = tab => tab && tab.isEmpty === false && !tab.hasAttribute("busy");
      let fixture, guard, restored, panel;
      let closedFixture = false;
      try {
        frame.querySelector('[data-fennevia-action="customize-shell"]').click();
        await wait(() => customizing() && tile(), "PALETTE");
        tile().click();
        await wait(() => button() && document.getElementById(id)?.isConnected, "PLACED");
        frame.querySelector("[data-fennevia-customize-close]").click();
        await wait(() => !customizing() && button()?.disabled === false, "CUSTOMIZE_CLOSE");

        // SessionWindowUI.undoCloseTab removes a lone blank tab on restore.
        // Keep the original tab alive, even for a fresh about:blank window.
        guard = gBrowser.addTrustedTab("about:blank", { skipAnimation: true });
        fixture = gBrowser.addTrustedTab("about:robots", { skipAnimation: true });
        gBrowser.selectedTab = fixture;
        await wait(() => fixtureReady(fixture), "LOAD");
        await TabStateFlusher.flush(fixture.linkedBrowser);
        gBrowser.removeTab(fixture, { animate: false });
        closedFixture = true;
        await wait(() => gBrowser.openTabs.length === 2 && SessionStore.getClosedTabCount() === 1 &&
          SessionStore.getClosedTabCountForWindow(window) === 1, "CLOSED_TAB");

        if (getComputedStyle(top).opacity !== "1") {
          window.dispatchEvent(new KeyboardEvent("keydown", {
            key: "ArrowUp", ctrlKey: true, altKey: true, shiftKey: true, bubbles: true, cancelable: true,
          }));
        }
        await wait(() => getComputedStyle(top).opacity === "1" && !button()?.closest("[inert]") &&
          button()?.getBoundingClientRect().width > 0, "REVEAL");
        const host = button();
        host.click();
        await wait(() => history()?.closest("panel")?.state === "open" &&
          history().getBoundingClientRect().height > 0, "PANEL");
        panel = history().closest("panel");
        check(panel.id === "customizationui-widget-panel" &&
          (panel.anchorNode === host || host.contains(panel.anchorNode)), "ANCHOR");
        const recent = history().querySelector("#appMenuRecentlyClosedTabs");
        check(recent && !recent.disabled, "RECENT");
        recent.click();
        const rows = () => panel.querySelectorAll(
          "#appMenu-library-recentlyClosedTabs toolbarbutton[source-window-id]"
        );
        await wait(() => rows().length === 1 && rows()[0].getBoundingClientRect().width > 0 &&
          !panel.querySelector("panelmultiview[transitioning]"), "SUBVIEW");
        check(SessionStore.getClosedTabCount() === 1 && !rows()[0].disabled, "SINGLE_FIXTURE");
        rows()[0].click();
        await wait(() => gBrowser.openTabs.length === 3 &&
          gBrowser.selectedTab !== original && gBrowser.selectedTab !== guard &&
          SessionStore.getClosedTabCount() === 0, "RESTORE");
        restored = gBrowser.selectedTab;
        closedFixture = false;
        await wait(() => fixtureReady(restored), "RESTORED_LOAD");
        await wait(() => !panel.isConnected || panel.state === "closed", "DISMISS");
      } finally {
        try {
          (panel ?? history()?.closest("panel"))?.hidePopup();
          if (customizing()) frame.querySelector("[data-fennevia-customize-close]")?.click();
          if (Services.prefs.prefHasUserValue(pref)) Services.prefs.clearUserPref(pref);
          if (!previous && placement()) window.CustomizableUI.removeWidgetFromArea(id);
        } finally {
          if (gBrowser.openTabs.includes(original)) gBrowser.selectedTab = original;
          for (const tab of [...gBrowser.openTabs]) {
            if (tab === guard || tab === fixture || tab === restored) {
              gBrowser.removeTab(tab, { animate: false, skipSessionStore: true });
            }
          }
          if (closedFixture && SessionStore.getClosedTabCountForWindow(window) === 1) {
            SessionStore.forgetClosedTab(window, 0);
          }
        }
      }
      await wait(() => healthy() && !button() && !customizing() &&
        !Services.prefs.prefHasUserValue(pref) && placement()?.area === previous?.area &&
        placement()?.position === previous?.position && SessionStore.getClosedTabCount() === 0 &&
        gBrowser.openTabs.length === 1 && gBrowser.selectedTab === original, "CLEANUP");
      return { placed: true, anchored: true, restored: true, dismissed: true, cleaned: true };
    })();
    `,
    60_000,
  );
  assert.deepEqual(evidence, {
    placed: true,
    anchored: true,
    restored: true,
    dismissed: true,
    cleaned: true,
  });
  return evidence;
}
