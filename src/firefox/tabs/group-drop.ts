// SPDX-License-Identifier: MPL-2.0
import type { FirefoxBridgeBoundary } from "../bridge-boundary.ts";
import type { FirefoxTabDragTransfer } from "./drag-coordinator.ts";
import {
  createTabsError,
  getDocumentElementById,
  isFunction,
  isNativeRecord,
  isOwnedElement,
  type NativeRecord,
  type NativeTab,
} from "./support.ts";

// Firefox 162 drag-and-drop.mjs:2528-2543. Tabbrowser.prefs.tabGroupsEnabled
// reads browser.tabs.groups.enabled. Leave colour selection to Firefox.
function creationOptions(window: NativeRecord) {
  const browser = window.gBrowser;
  const prefs = isNativeRecord(window.Services) ? window.Services.prefs : null;
  if (
    !isNativeRecord(browser) ||
    !isFunction(browser.addTabGroup) ||
    !isNativeRecord(prefs) ||
    !isFunction(prefs.getBoolPref) ||
    !isFunction(prefs.getIntPref) ||
    prefs.getBoolPref("browser.tabs.groups.enabled", false) !== true ||
    prefs.getBoolPref("browser.tabs.dragDrop.createGroup.enabled", false) !==
      true
  )
    return;
  const delay = prefs.getIntPref(
    "browser.tabs.dragDrop.createGroup.delayMS",
    -1,
  );
  const menu = browser.tabGroupMenu;
  const metrics = browser.TabMetrics;
  if (
    typeof delay !== "number" ||
    !Number.isSafeInteger(delay) ||
    delay < 0 ||
    delay > 2_147_483_647 ||
    !isOwnedElement(menu, window.document, "tabgroup-menu") ||
    menu !== getDocumentElementById(window, "tab-group-editor") ||
    !isFunction(menu.openCreateModal) ||
    !("nextUnusedColor" in menu) ||
    !isNativeRecord(metrics) ||
    !isFunction(metrics.userTriggeredContext) ||
    !isNativeRecord(metrics.METRIC_SOURCE)
  )
    return;
  const source = metrics.METRIC_SOURCE.DRAG_AND_DROP;
  if (typeof source !== "string" || !source) return;
  return {
    delay,
    add: browser.addTabGroup,
    metrics,
    context: metrics.userTriggeredContext,
    source,
  };
}

export function groupCreationDelay(window: NativeRecord): number | null {
  return creationOptions(window)?.delay ?? null;
}

function ordinaryTab(tab: NativeTab, document: NativeRecord): boolean {
  return (
    isNativeRecord(tab) &&
    tab.ownerDocument === document &&
    tab.isConnected !== false &&
    tab.isOpen !== false &&
    !tab.closing &&
    !tab.pinned &&
    isFunction(tab.hasAttribute) &&
    !tab.hasAttribute("pinned")
  );
}

export function dropTabsOnGroup(
  boundary: FirefoxBridgeBoundary,
  window: NativeRecord,
  transfer: FirefoxTabDragTransfer,
  member: NativeTab,
  group: NativeRecord | null,
): number {
  const stale = () =>
    createTabsError(
      boundary,
      "FENNEVIA_FIREFOX_TAB_GROUP_STALE",
      "firefox-tabs-drag",
      "MozTabbrowserTab.group",
    );
  const browser = window.gBrowser;
  const document = window.document;
  if (
    !isNativeRecord(browser) ||
    !isNativeRecord(document) ||
    transfer.pinned !== false ||
    transfer.operation === "move-group" ||
    !Array.isArray(transfer.movingTabs)
  )
    throw stale();
  const open = browser.openTabs;
  const captured = new Set(transfer.movingTabs);
  if (
    !Array.isArray(open) ||
    !open.includes(member) ||
    !ordinaryTab(member, document) ||
    captured.has(member) ||
    !captured.has(transfer.tab) ||
    captured.size !== transfer.movingTabs.length ||
    captured.size > 1000
  )
    throw stale();
  // Native addTabs also accepts foreign and pinned tabs and can unpin or
  // adopt them. Check the complete selection before the first mutation.
  const moving: NativeTab[] = open.filter((tab) => captured.has(tab));
  const multiple = moving.length > 1;
  if (moving.length !== captured.size || new Set(moving).size !== captured.size)
    throw stale();
  for (const tab of moving) {
    if (
      !ordinaryTab(tab, document) ||
      tab.splitview ||
      tab.hasAttribute("multiselected") !== multiple
    )
      throw stale();
    const origin = tab.group;
    if (
      origin &&
      (!group ||
        origin === group ||
        !isOwnedElement(origin, document, "tab-group"))
    )
      throw stale();
  }

  let perform: () => unknown;
  if (group) {
    const add = group.addTabs;
    if (
      member.group !== group ||
      !isOwnedElement(group, document, "tab-group") ||
      !isFunction(add)
    )
      throw stale();
    perform = () => {
      Reflect.apply(add, group, [moving]);
      return group;
    };
  } else {
    const create = creationOptions(window);
    if (
      !create ||
      moving.length !== 1 ||
      member.group ||
      member.splitview ||
      member.hasAttribute("multiselected")
    )
      throw stale();
    perform = () => {
      // Tabbrowser.sys.mjs:4360-4369,9536-9538 opens Firefox's own editor
      // on TabGroupCreateByUser. Do not dispatch that event a second time.
      const metricsContext = Reflect.apply(create.context, create.metrics, [
        create.source,
      ]);
      if (
        !isNativeRecord(metricsContext) ||
        metricsContext.isUserTriggered !== true
      )
        return null;
      return Reflect.apply(create.add, browser, [
        [member, transfer.tab],
        { insertBefore: member, metricsContext },
      ]);
    };
  }
  const rejected = (cause?: unknown) =>
    createTabsError(
      boundary,
      "FENNEVIA_FIREFOX_TAB_GROUP_REJECTED",
      "firefox-tabs-drag",
      group ? "MozTabbrowserTabGroup.addTabs" : "window.gBrowser.addTabGroup",
      cause,
    );
  try {
    const destination = perform();
    const after = browser.openTabs;
    const remaining = new Set(Array.isArray(after) ? after : []);
    if (
      isOwnedElement(destination, document, "tab-group") &&
      member.group === destination &&
      Array.isArray(after) &&
      remaining.has(member) &&
      moving.every((tab) => tab.group === destination && remaining.has(tab))
    ) {
      return after.indexOf(transfer.tab);
    }
  } catch (cause) {
    throw rejected(cause);
  }
  throw rejected();
}
