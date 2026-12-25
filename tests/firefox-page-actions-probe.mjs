// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";

// Only the marked, disposable profile may run this probe. Cancel Firefox's
// editor for a new fixture bookmark. Do not read or overwrite the clipboard.
export async function runPageActionsProbe(client) {
  const evidence = await client.execute(
    `
    return (async () => {
      const check = (ok, code) => {
        if (!ok) throw new Error("FENNEVIA_PAGE_ACTION_" + code);
      };
      const healthy = () => document.documentElement.hasAttribute("data-fennevia-active") &&
        document.documentElement.hasAttribute("data-fennevia-healthy");
      const wait = async (ready, code) => {
        const deadline = Date.now() + 5000;
        while (!ready()) {
          check(healthy(), "HEALTH");
          check(Date.now() < deadline, code);
          await new Promise(resolve => window.setTimeout(resolve, 25));
        }
      };
      const original = gBrowser.selectedTab;
      const popup = document.getElementById("fennevia-address-popup-root");
      const input = popup?.querySelector("[data-fennevia-address-popup-input]");
      const action = name => popup.querySelector('[data-fennevia-page-action="' + name + '"]');
      const hidden = () => popup.getAttribute("data-fennevia-address-popup-phase") === "hidden";
      const open = async () => {
        const event = new CustomEvent("command", { bubbles: true, cancelable: true });
        Object.defineProperty(event, "sourceEvent", { value: { target: { id: "focusURLBar" } } });
        document.getElementById("Browser:OpenLocation").dispatchEvent(event);
        await wait(() => !hidden() && document.activeElement === input &&
          getComputedStyle(popup.querySelector('[role="dialog"]')).opacity === "1", "EDIT");
      };
      const click = name => {
        const button = action(name);
        check(button && !button.disabled && button.getAttribute("aria-label"), "CONTROL");
        const rect = button.getBoundingClientRect();
        const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
        check(rect.width >= 24 && button.contains(document.elementFromPoint(x,y)), "GEOMETRY");
        for (const type of ["mousedown","mouseup"]) {
          window.synthesizeMouseEvent(type, x, y, {button:0, clickCount:1}, {toWindow:true});
        }
      };
      const editor = () => document.getElementById("editBookmarkPanel");
      const {PrivateBrowsingUtils} = ChromeUtils.importESModule("resource://gre/modules/PrivateBrowsingUtils.sys.mjs");
      check(healthy() && popup && input && gBrowser.openTabs.length === 1 &&
        !PrivateBrowsingUtils.isWindowPrivate(window), "ISOLATION");
      const fixture = gBrowser.addTrustedTab("about:mozilla", { skipAnimation: true });
      let createdSplit;
      try {
        gBrowser.selectedTab = fixture;
        await wait(() => fixture.isEmpty === false && !fixture.hasAttribute("busy") &&
          gURLBar.getAttribute("pageproxystate") === "valid" &&
          BookmarkingUI.status === BookmarkingUI.STATUS_UNSTARRED &&
          Services.focus.activeWindow === window, "READY");
        check(StarUI.showForNewBookmarks, "BOOKMARK_PREFERENCE");
        await open();
        check(!!action("copy-clean-link"), "COPY_AVAILABLE");
        check(!!action("search-tabs"), "SEARCH_AVAILABLE");
        check(!!action("split-view"), "SPLIT_AVAILABLE");
        check(!!action("bookmark"), "BOOKMARK_AVAILABLE");
        click("bookmark");
        await wait(() => hidden() && editor()?.state === "open", "BOOKMARK_OPEN");
        check(editor().getBoundingClientRect().width > 0, "BOOKMARK_PANEL");
        document.getElementById("editBookmarkPanelRemoveButton").click();
        await wait(() => editor().state === "closed" &&
          BookmarkingUI.status === BookmarkingUI.STATUS_UNSTARRED, "BOOKMARK_CANCEL");
        gBrowser.selectedBrowser.focus();
        await open();
        click("search-tabs");
        await wait(() => hidden() && document.activeElement === gURLBar.inputField &&
          gURLBar.searchMode?.source === UrlbarShared.RESULT_SOURCE.TABS, "SEARCH_MODE");
        gURLBar.handleRevert();
        gURLBar.view.close();
        gBrowser.selectedBrowser.focus();
        await open();
        click("split-view");
        await wait(() => hidden() && fixture.splitview?.tabs.length === 2, "SPLIT_CREATE");
        createdSplit = fixture.splitview.tabs.find(tab => tab !== fixture);
        check(createdSplit && createdSplit !== original, "SPLIT_TARGET");
        fixture.splitview.unsplitTabs();
        await wait(() => !fixture.splitview && !createdSplit.splitview, "SPLIT_REMOVE");
      } finally {
        if (editor()?.state === "open") document.getElementById("editBookmarkPanelRemoveButton").click();
        if (fixture.splitview) fixture.splitview.unsplitTabs();
        if (gBrowser.openTabs.includes(original)) gBrowser.selectedTab = original;
        for (const tab of [createdSplit, fixture]) {
          if (tab && gBrowser.openTabs.includes(tab)) {
            gBrowser.removeTab(tab, {animate:false, skipSessionStore:true});
          }
        }
      }
      await wait(() => gBrowser.selectedTab === original && gBrowser.openTabs.length === 1, "CLEANUP");
      return { bookmark: true, search: true, split: true, copyAvailable: true, healthy: healthy() };
    })();
    `,
    50_000,
  );
  assert.deepEqual(evidence, {
    bookmark: true,
    search: true,
    split: true,
    copyAvailable: true,
    healthy: true,
  });
  return evidence;
}
