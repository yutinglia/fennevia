// SPDX-License-Identifier: MPL-2.0
import type { UrlbarQuickAction } from "../../app/urlbar-coverage-state.ts";
import {
  hasAttribute,
  isFunction,
  isNativeElement,
  isNativeRecord,
  isOwnerVisible,
  readAttribute,
  readElement,
  type NativeRecord,
} from "./support.ts";

// Firefox 162, browser/base/content/browser-sets.{inc.xhtml,js}. These are
// window-local chrome commands, never IDs or arguments supplied by the UI.
const commandIds = {
  bookmark: "Browser:AddBookmarkAs",
  "search-tabs": "Browser:SearchTabs",
  "copy-clean-link": "Browser:CopyTabURL",
  "split-view": "Browser:AddTabSplitView",
} as const;

function commandFor(window: NativeRecord, action: UrlbarQuickAction) {
  const command = readElement(window, commandIds[action]);
  if (
    !isNativeElement(command) ||
    command.ownerDocument !== window.document ||
    command.isConnected !== true ||
    command.localName !== "command" ||
    !isOwnerVisible(command) ||
    command.disabled === true ||
    hasAttribute(command, "disabled") ||
    !isFunction(command.doCommand)
  )
    return null;
  return command;
}

function hasCommittedPage(urlbar: unknown): boolean {
  return (
    isNativeElement(urlbar) &&
    readAttribute(urlbar, "pageproxystate") === "valid" &&
    !hasAttribute(urlbar, "usertyping")
  );
}

function bookmarkState(window: NativeRecord): boolean | undefined {
  const owner = window.BookmarkingUI;
  const star = readElement(window, "star-button-box");
  if (
    !isNativeRecord(owner) ||
    !("anchor" in owner) ||
    !isNativeElement(readElement(window, "star-button")) ||
    !isNativeElement(star) ||
    !isOwnerVisible(star) ||
    hasAttribute(star, "disabled") ||
    !isNativeRecord(window.PlacesCommandHook) ||
    !isFunction(window.PlacesCommandHook.bookmarkPage) ||
    !isNativeRecord(window.gURLBar) ||
    !isNativeElement(window.gURLBar.inputField) ||
    !isFunction(window.gURLBar.focus)
  )
    return undefined;
  // The icon can still refer to the previous tab while Places is resolving.
  const status = owner.status;
  if (typeof status !== "number" || status === owner.STATUS_UPDATING)
    return undefined;
  if (status === owner.STATUS_STARRED) return true;
  if (status === owner.STATUS_UNSTARRED) return false;
  return undefined;
}

function canSplit(window: NativeRecord, tab: NativeRecord): boolean {
  // Match the feature gate in tab-context-menu.js as well as the keyboard
  // command's tab conditions. The native URL bar icon only indicates a split
  // that's already active, so its visibility cannot authorize a new one.
  const prefs = isNativeRecord(window.Services) ? window.Services.prefs : null;
  return (
    isNativeRecord(prefs) &&
    isFunction(prefs.getBoolPref) &&
    prefs.getBoolPref("browser.tabs.splitView.enabled", false) === true &&
    isNativeRecord(window.BrowserCommands) &&
    isFunction(window.BrowserCommands.addTabSplitView) &&
    tab.pinned === false &&
    tab.hidden === false &&
    tab.splitview === null &&
    isNativeElement(tab) &&
    !hasAttribute(tab, "customizemode")
  );
}

export function readQuickActions(
  window: NativeRecord,
  supportsCleanCopy: boolean,
) {
  const actions: UrlbarQuickAction[] = [];
  let bookmarked: boolean | undefined;
  const tab = isNativeRecord(window.gBrowser)
    ? window.gBrowser.selectedTab
    : null;
  const urlbar = window.gURLBar;
  if (
    activeWindow(window) &&
    isNativeRecord(tab) &&
    tab.isOpen === true &&
    isNativeElement(urlbar)
  ) {
    const committed = hasCommittedPage(urlbar);
    if (committed && commandFor(window, "bookmark")) {
      bookmarked = bookmarkState(window);
      if (bookmarked !== undefined) actions.push("bookmark");
    }
    if (
      commandFor(window, "search-tabs") &&
      isNativeRecord(window.PlacesCommandHook) &&
      isFunction(window.PlacesCommandHook.searchTabs) &&
      isFunction(urlbar.search) &&
      isNativeRecord(window.BrowserWindowTracker) &&
      isFunction(window.BrowserWindowTracker.getTopWindow) &&
      window.BrowserWindowTracker.getTopWindow() === window
    ) {
      actions.push("search-tabs");
    }
    if (
      committed &&
      supportsCleanCopy &&
      commandFor(window, "copy-clean-link")
    ) {
      actions.push("copy-clean-link");
    }
    if (commandFor(window, "split-view") && canSplit(window, tab))
      actions.push("split-view");
  }
  return {
    quickActions: Object.freeze(actions),
    ...(bookmarked === undefined ? {} : { bookmarked }),
  };
}

function activeWindow(window: NativeRecord): boolean {
  const focus = isNativeRecord(window.Services) ? window.Services.focus : null;
  return (
    window.closed !== true &&
    isNativeRecord(focus) &&
    focus.activeWindow === window
  );
}

function visibleInWindow(window: NativeRecord, node: unknown): boolean {
  if (
    !isNativeElement(node) ||
    node.ownerDocument !== window.document ||
    node.isConnected !== true ||
    !isFunction(node.getBoundingClientRect) ||
    !isFunction(window.getComputedStyle)
  )
    return false;
  const rect = node.getBoundingClientRect();
  const style = window.getComputedStyle(node);
  return (
    isNativeRecord(style) &&
    style.visibility === "visible" &&
    style.display !== "none" &&
    isNativeRecord(rect) &&
    typeof rect.width === "number" &&
    rect.width > 0 &&
    typeof rect.height === "number" &&
    rect.height > 0
  );
}

function focusBookmarkOwner(window: NativeRecord): boolean {
  const urlbar = window.gURLBar;
  const document = window.document;
  const owner = window.BookmarkingUI;
  if (
    !isNativeRecord(urlbar) ||
    !isFunction(urlbar.focus) ||
    !isNativeRecord(document) ||
    !isNativeRecord(owner)
  )
    return false;
  // NativeUi holds the original toolbar while Places prepares the async edit
  // panel. Flush layout before Firefox picks its anchor without flushing.
  urlbar.focus();
  return (
    document.activeElement === urlbar.inputField &&
    visibleInWindow(window, urlbar.inputField) &&
    visibleInWindow(window, owner.anchor)
  );
}

export async function invokeQuickAction(
  window: NativeRecord,
  action: UrlbarQuickAction,
  supportsCleanCopy: boolean,
  reveal: () => boolean,
  disposed: () => boolean,
): Promise<boolean> {
  const browser = window.gBrowser;
  if (
    !isNativeRecord(browser) ||
    !readQuickActions(window, supportsCleanCopy).quickActions.includes(action)
  )
    return false;
  const tab = browser.selectedTab;
  const stillCurrent = () =>
    !disposed() &&
    activeWindow(window) &&
    browser.selectedTab === tab &&
    isNativeRecord(tab) &&
    tab.isOpen === true;
  // Both revealing native chrome and focusing it can synchronously run code
  // that switches tabs, closes the window or disposes this bridge.
  if (action !== "copy-clean-link" && (reveal() !== true || !stillCurrent()))
    return false;
  if (action === "bookmark" && (!focusBookmarkOwner(window) || !stillCurrent()))
    return false;
  const command = commandFor(window, action);
  if (!command || !isFunction(command.doCommand)) return false;
  const places = window.PlacesCommandHook;
  switch (action) {
    case "bookmark":
      if (
        !hasCommittedPage(window.gURLBar) ||
        bookmarkState(window) === undefined ||
        !isNativeRecord(places) ||
        !isFunction(places.bookmarkPage)
      )
        return false;
      await places.bookmarkPage();
      break;
    case "search-tabs": {
      // PlacesCommandHook.searchTabs uses the top browser window by default.
      const tracker = window.BrowserWindowTracker;
      if (
        !isNativeRecord(places) ||
        !isFunction(places.searchTabs) ||
        !isNativeRecord(tracker) ||
        !isFunction(tracker.getTopWindow) ||
        tracker.getTopWindow() !== window
      )
        return false;
      await places.searchTabs("shortcut");
      break;
    }
    case "split-view":
      if (!isNativeRecord(tab) || !canSplit(window, tab)) return false;
      command.doCommand();
      break;
    case "copy-clean-link":
      // Firefox owns both the tracking-parameter policy and clipboard write.
      command.doCommand();
      break;
  }
  return !disposed();
}
