// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";

// Fresh, marker-owned normal window only. Firefox owns both destinations.
// Check chrome state and focus without reading either destination's contents.
export async function runSidebarWidgetProbe(client) {
  const evidence = await client.execute(
    `
    return (async () => {
      const { PrivateBrowsingUtils } = ChromeUtils.importESModule(
        "resource://gre/modules/PrivateBrowsingUtils.sys.mjs"
      );
      const check = (ok, phase) => {
        if (!ok) throw new Error("FENNEVIA_SIDEBAR_WIDGET_" + phase);
      };
      const root = document.documentElement;
      const healthy = () => root.hasAttribute("data-fennevia-healthy") &&
        root.hasAttribute("data-fennevia-active") && !root.hasAttribute("data-fennevia-failed");
      const wait = async (test, phase) => {
        const end = Date.now() + 5000;
        for (;;) {
          check(healthy(), "HEALTH");
          if (test()) return;
          check(Date.now() < end, phase);
          await new Promise(resolve => window.setTimeout(resolve, 20));
        }
      };
      const original = gBrowser.selectedTab;
      const frame = document.getElementById("fennevia-shell-frame-host");
      const top = document.getElementById("fennevia-shell-top-root");
      const panel = top?.querySelector('[data-fennevia-edge-panel="top"]');
      const customize = () => panel.querySelector('[data-fennevia-action="customize-shell"]');
      const close = () => frame.querySelector("[data-fennevia-customize-close]");
      const customizing = () => frame.hasAttribute("data-fennevia-customize-active");
      const topClosed = () => top.getAttribute("data-fennevia-visible") === "false";
      const contentFocused = () => document.activeElement === original.linkedBrowser;
      const layout = "fennevia.customize.layout";
      const sidebar = window.SidebarController;
      const launcher = document.getElementById("sidebar-container");
      const view = window.FirefoxViewHandler;
      const cui = window.CustomizableUI;
      check(!PrivateBrowsingUtils.isWindowPrivate(window) && healthy() && panel && customize() &&
        !customizing() && !Services.prefs.prefHasUserValue(layout) &&
        gBrowser.openTabs.length === 1 && gBrowser.openTabs[0] === original &&
        !original.group && !original.pinned && !original.splitview, "FIXTURE");
      check(view && !view.tab && cui.getWidget("firefox-view-button"), "VIEW_ENTRY");
      check(launcher && sidebar && cui.getWidget("sidebar-button"), "SIDEBAR_ENTRY");
      await sidebar.promiseInitialized;
      await sidebar.waitUntilStable();
      const collapsed = () => !sidebar.launcherVisible && launcher.hidden && !sidebar.isOpen;
      const restoredLauncher = sidebar.launcherVisible && !launcher.hidden && !sidebar.isOpen;
      check(sidebar.sidebarRevampEnabled && !sidebar.sidebarVerticalTabsEnabled &&
        sidebar.sidebarRevampVisibility === "hide-on-close" && (collapsed() || restoredLauncher) &&
        !root.hasAttribute("data-fennevia-native-ui-revealed"), "SIDEBAR_DEFAULT");

      const ids = ["sidebar-button", "firefox-view-button"];
      const previous = ids.map(id => cui.getPlacementOfWidget(id));
      const messages = await document.l10n.formatMessages([
        { id: "show-sidebars" }, { id: "toolbar-button-firefox-view-3" },
      ]);
      const labels = messages.map(m => m?.attributes?.find(a => a.name === "label")?.value);
      check(labels.every(Boolean), "LABELS");
      const tile = i => Array.from(frame.querySelectorAll(
        '[data-fennevia-customize-kind="built-in"] button[data-fennevia-customize-add]'
      )).find(node => node.title === labels[i]);
      const host = i => Array.from(panel.querySelectorAll(
        'button[data-fennevia-toolbar-widget-kind="built-in"]'
      )).find(node => node.getAttribute("aria-label") === labels[i]);
      const shown = node => node && getComputedStyle(node).visibility === "visible" &&
        node.getBoundingClientRect().width > 0 && node.getBoundingClientRect().height > 0;
      const reveal = async () => {
        if (top.getAttribute("data-fennevia-visible") !== "true") {
          window.dispatchEvent(new KeyboardEvent("keydown", {
            key: "ArrowUp", ctrlKey: true, altKey: true, shiftKey: true,
            bubbles: true, cancelable: true,
          }));
        }
        await wait(() => Services.focus.activeWindow === window &&
          getComputedStyle(panel).opacity === "1" && !panel.closest("[inert]"), "REVEAL");
      };
      const invoke = async i => {
        await reveal();
        const button = host(i);
        check(!customizing() && shown(button) && !button.disabled, "CONTROL");
        button.focus({ preventScroll: true });
        check(document.activeElement === button, "CONTROL_FOCUS");
        button.click();
      };
      const restoreView = () => {
        if (gBrowser.selectedTab !== original) gBrowser.selectedTab = original;
        if (view.tab) gBrowser.removeTab(view.tab, { animate: false, skipSessionStore: true });
      };
      const restoreLauncher = async () => {
        await sidebar.waitUntilStable();
        if (sidebar.launcherVisible !== restoredLauncher) await sidebar.handleToolbarButtonClick();
        await sidebar.waitUntilStable();
      };
      try {
        original.linkedBrowser.focus();
        await wait(contentFocused, "ORIGIN");
        await reveal();
        customize().click();
        await wait(() => customizing() && close() && document.activeElement === close(), "CUSTOMIZE_FOCUS");
        for (const [i, id] of ids.entries()) {
          await wait(() => tile(i)?.disabled === false, i ? "VIEW_TILE" : "SIDEBAR_TILE");
          tile(i).click();
          await wait(() => host(i) && document.getElementById(id)?.isConnected,
            i ? "VIEW_PLACED" : "SIDEBAR_PLACED");
        }
        close().click();
        await wait(() => !customizing() && !close() && ids.every((_, i) => host(i)?.disabled === false) &&
          topClosed() && contentFocused(), "CUSTOMIZE_RESTORE");

        // Firefox View is a hidden tab owned by FirefoxViewHandler, not an
        // extra row in the regular tab strip. Its native button tracks selection.
        await invoke(1);
        await wait(() => view.tab && view.tab !== original && view.tab === gBrowser.selectedTab &&
          view.tab.hidden && !view.tab.hasAttribute("busy") && !view.tab.isEmpty &&
          view.button?.getAttribute("aria-pressed") === "true", "VIEW_OPEN");
        gBrowser.selectedTab = original;
        await wait(() => view.button?.getAttribute("aria-pressed") === "false", "VIEW_DESELECT");
        restoreView();
        await wait(() => !view.tab && gBrowser.selectedTab === original, "VIEW_CLOSE");

        // On the stock horizontal layout the toolbar command toggles the
        // launcher. Its hidden flag alone cannot detect a CSS-collapsed sidebar.
        original.linkedBrowser.focus();
        await wait(contentFocused, "SIDEBAR_ORIGIN");
        await invoke(0);
        await wait(() => sidebar.launcherVisible && !launcher.hidden, "SIDEBAR_OPEN");
        await sidebar.waitUntilStable();
        await wait(() => shown(launcher) && shown(sidebar.sidebarMain), "SIDEBAR_VISIBLE");
        await invoke(0);
        await wait(collapsed, "SIDEBAR_CLOSE");
        await sidebar.waitUntilStable();
        check(!shown(launcher) && gBrowser.selectedTab === original, "SIDEBAR_RESTORE");
        if (!topClosed()) {
          const escape = new KeyboardEvent("keydown", {
            key: "Escape", bubbles: true, cancelable: true,
          });
          window.dispatchEvent(escape);
          check(escape.defaultPrevented, "ESCAPE_HANDLED");
        }
        await wait(() => topClosed() && contentFocused(), "SIDEBAR_FOCUS");
        await wait(() => !root.hasAttribute("data-fennevia-native-ui-revealed"), "SIDEBAR_NATIVE_REST");
        // A launcher left open by Firefox across an orientation change
        // must stay collapsed at rest and work on the first explicit click.
        await sidebar.handleToolbarButtonClick();
        await sidebar.waitUntilStable();
        check(sidebar.launcherVisible && !launcher.hidden && !shown(launcher), "RESTING_LAUNCHER");
        await invoke(0);
        await wait(() => shown(launcher) && shown(sidebar.sidebarMain), "REMEMBERED_LAUNCHER");
        await invoke(0);
        await wait(collapsed, "REMEMBERED_CLOSE");
        await sidebar.waitUntilStable();
        await wait(() => !root.hasAttribute("data-fennevia-native-ui-revealed"), "REMEMBERED_REST");
      } finally {
        try {
          restoreView();
          await restoreLauncher();
        } finally {
          if (customizing()) close()?.click();
          if (Services.prefs.prefHasUserValue(layout)) Services.prefs.clearUserPref(layout);
          for (const [i, id] of ids.entries()) {
            if (!previous[i] && cui.getPlacementOfWidget(id)) cui.removeWidgetFromArea(id);
          }
        }
      }
      await wait(() => !customizing() && !view.tab && !sidebar.isOpen &&
        sidebar.launcherVisible === restoredLauncher && !shown(launcher) &&
        !Services.prefs.prefHasUserValue(layout) && ids.every((id, i) => {
          const now = cui.getPlacementOfWidget(id);
          return !host(i) && now?.area === previous[i]?.area && now?.position === previous[i]?.position;
        }) && gBrowser.openTabs.length === 1 && gBrowser.selectedTab === original, "CLEANUP");
      return { placed: true, customizeFocus: true, firefoxView: true, sidebarVisible: true,
        sidebarClosed: true, sidebarFocus: true, restored: true };
    })();
    `,
    60_000,
  );
  assert.deepEqual(evidence, {
    placed: true,
    customizeFocus: true,
    firefoxView: true,
    sidebarVisible: true,
    sidebarClosed: true,
    sidebarFocus: true,
    restored: true,
  });
  return evidence;
}
