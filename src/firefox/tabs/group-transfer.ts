// SPDX-License-Identifier: MPL-2.0
import type { FirefoxBridgeBoundary } from "../bridge-boundary.ts";
import type { FirefoxTabDragTransfer } from "./drag-coordinator.ts";
import { splitFor } from "./organization.ts";
import {
  createTabsError,
  isFunction,
  isNativeRecord,
  isOwnedElement,
  type NativeRecord,
  type NativeTab,
} from "./support.ts";

const stale = (boundary: FirefoxBridgeBoundary) =>
  createTabsError(
    boundary,
    "FENNEVIA_FIREFOX_TAB_GROUP_STALE",
    "firefox-tabs-drag",
    "MozTabbrowserTab.group",
  );

// The native group's flattened order must exactly match one contiguous run
// of open, unpinned members. A closing tab may still be in group.tabs.
function membersOf(
  group: unknown,
  document: unknown,
  open: unknown,
): NativeTab[] | null {
  if (!isOwnedElement(group, document, "tab-group") || !Array.isArray(open))
    return null;
  const members = group.tabs;
  if (!Array.isArray(members) || !members.length) return null;
  const start = open.indexOf(members[0]);
  if (
    start < 0 ||
    open.filter((tab) => tab?.group === group).length !== members.length
  )
    return null;
  for (const [i, tab] of members.entries()) {
    if (
      tab !== open[start + i] ||
      !isNativeRecord(tab) ||
      tab.group !== group ||
      tab.ownerDocument !== document ||
      tab.isConnected !== true ||
      tab.isOpen !== true ||
      !isFunction(tab.getAttribute) ||
      !isFunction(tab.hasAttribute) ||
      tab.hasAttribute("pinned")
    )
      return null;
  }
  return members;
}

const matches = (
  current: readonly NativeTab[] | null,
  expected: readonly NativeTab[],
) =>
  current?.length === expected.length &&
  current.every((tab, i) => tab === expected[i]);

export function createGroupDrag(
  boundary: FirefoxBridgeBoundary,
  tab: NativeTab,
  group: unknown,
  document: unknown,
) {
  if (!isNativeRecord(document)) throw stale(boundary);
  const owner = document.defaultView;
  if (
    !isNativeRecord(owner) ||
    owner.closed === true ||
    owner.document !== document ||
    !isNativeRecord(owner.gBrowser)
  )
    throw stale(boundary);
  boundary.assertOwnsWindow(owner);
  const browser = owner.gBrowser;
  const members = membersOf(group, document, browser.openTabs);
  if (!members?.includes(tab)) throw stale(boundary);
  const movingTabs = Object.freeze(members.slice());
  return {
    operation: "move-group" as const,
    movingTabs,
    isActive(): boolean {
      try {
        boundary.assertOwnsWindow(owner);
        return (
          owner.closed !== true &&
          document.defaultView === owner &&
          owner.document === document &&
          owner.gBrowser === browser &&
          tab.group === group &&
          matches(membersOf(group, document, browser.openTabs), movingTabs)
        );
      } catch {
        // A closed source or a disappearing native group cancels the drag.
        return false;
      }
    },
  };
}

function sourceGroup(
  boundary: FirefoxBridgeBoundary,
  transfer: FirefoxTabDragTransfer,
) {
  if (
    transfer.operation !== "move-group" ||
    transfer.pinned ||
    transfer.sourceWindowKind !== boundary.snapshot().windowKind ||
    !transfer.movingTabs.includes(transfer.tab) ||
    !transfer.isActive()
  )
    throw stale(boundary);
  const group = transfer.tab.group;
  if (!isOwnedElement(group, transfer.tab.ownerDocument, "tab-group"))
    throw stale(boundary);
  return group;
}

function destination(
  boundary: FirefoxBridgeBoundary,
  browser: NativeRecord,
  document: unknown,
  index: number,
) {
  const owner = isNativeRecord(document) && document.defaultView;
  if (
    !isNativeRecord(owner) ||
    owner.closed === true ||
    owner.document !== document ||
    owner.gBrowser !== browser
  )
    throw stale(boundary);
  boundary.assertOwnsWindow(owner);
  const tabs = browser.openTabs;
  if (
    !Array.isArray(tabs) ||
    !Number.isSafeInteger(index) ||
    index < 0 ||
    index > tabs.length
  )
    throw stale(boundary);
  const open: NativeTab[] = tabs.slice();
  const pinned = open.filter((tab) => tab.hasAttribute("pinned")).length;
  return { open, slot: Math.max(index, pinned) };
}

function invoke(
  boundary: FirefoxBridgeBoundary,
  browser: NativeRecord,
  method: "moveTabsBefore" | "moveTabsAfter" | "adoptTabGroup",
  args: unknown[],
) {
  const action = browser[method];
  const symbol = `window.gBrowser.${method}`;
  if (!isFunction(action)) {
    throw createTabsError(
      boundary,
      "FENNEVIA_FIREFOX_TABS_CAPABILITY_MISSING",
      "firefox-tabs-drag",
      symbol,
    );
  }
  try {
    return Reflect.apply(action, browser, args);
  } catch (error) {
    throw createTabsError(
      boundary,
      "FENNEVIA_FIREFOX_TAB_GROUP_REJECTED",
      "firefox-tabs-drag",
      symbol,
      error,
    );
  }
}

// Firefox 162 Tabbrowser.sys.mjs:8228-8356 accepts the group itself. Always
// use the outermost neighbor as an anchor to avoid nesting or splitting it.
export function moveGroup(
  boundary: FirefoxBridgeBoundary,
  transfer: FirefoxTabDragTransfer,
  browser: NativeRecord,
  document: unknown,
  index: number,
) {
  const group = sourceGroup(boundary, transfer);
  const { open, slot } = destination(boundary, browser, document, index);
  const members = transfer.movingTabs;
  if (
    transfer.sourceContextId !== boundary.snapshot().contextId ||
    !matches(membersOf(group, document, open), members)
  )
    throw stale(boundary);
  const start = open.indexOf(members[0]);
  if (slot >= start && slot <= start + members.length)
    return open.indexOf(transfer.tab);
  const before = slot < start;
  const neighbor = open[before ? slot : slot - 1];
  const anchor = neighbor.group ?? neighbor.splitview ?? neighbor;
  const adjacent = neighbor.group
    ? membersOf(anchor, document, open)
    : neighbor.splitview
      ? splitFor(neighbor, document, new Set(open))?.tabs
      : [neighbor];
  if (!adjacent?.includes(neighbor) || neighbor.ownerDocument !== document)
    throw stale(boundary);
  const at = before
    ? open.indexOf(adjacent[0])
    : open.indexOf(adjacent[adjacent.length - 1]) + 1 - members.length;
  const method = before ? "moveTabsBefore" : "moveTabsAfter";
  invoke(boundary, browser, method, [[group], anchor]);
  open.splice(start, members.length);
  open.splice(at, 0, ...members);
  const result = browser.openTabs;
  if (
    !Array.isArray(result) ||
    !matches(result, open) ||
    !transfer.isActive()
  ) {
    throw createTabsError(
      boundary,
      "FENNEVIA_FIREFOX_TAB_MOVE_REJECTED",
      "firefox-tabs-drag",
      `window.gBrowser.${method}`,
    );
  }
  return result.indexOf(transfer.tab);
}

// tabgroup.mjs:598-616 flattens panes for tabs, but Firefox actually adopts
// tabsAndSplitViews. Check that both describe the same members in order.
function unitsMatch(
  group: NativeRecord,
  members: readonly NativeTab[],
  document: unknown,
) {
  const units = group.tabsAndSplitViews;
  if (!Array.isArray(units)) return false;
  const live = new Set(members);
  let i = 0;
  for (const unit of units) {
    const tab = members[i++];
    if (!tab) return false;
    if (!tab.splitview) {
      if (unit !== tab) return false;
    } else {
      const split = splitFor(tab, document, live);
      if (
        !split ||
        split.wrapper !== unit ||
        split.side !== 0 ||
        split.tabs[1] !== members[i++]
      )
        return false;
    }
  }
  return i === members.length;
}

export function adoptGroup(
  boundary: FirefoxBridgeBoundary,
  transfer: FirefoxTabDragTransfer,
  target: NativeRecord,
  document: unknown,
  index: number,
): NativeTab {
  const group = sourceGroup(boundary, transfer);
  const { open, slot } = destination(boundary, target, document, index);
  const sourceDocument = transfer.tab.ownerDocument;
  if (
    sourceDocument === document ||
    transfer.sourceContextId === boundary.snapshot().contextId ||
    !unitsMatch(group, transfer.movingTabs, sourceDocument)
  )
    throw stale(boundary);
  let tabIndex = slot;
  const neighbor = open[slot]?.group;
  if (neighbor && neighbor === open[slot - 1]?.group) {
    const adjacent = membersOf(neighbor, document, open);
    if (!adjacent) throw stale(boundary);
    tabIndex = open.indexOf(adjacent[0]) + adjacent.length;
  }
  // Firefox 162 drag-and-drop.mjs:495 and Tabbrowser.sys.mjs:4485. Firefox
  // preserves the native metadata and handles each split as a unit.
  const splitSides = transfer.movingTabs.map((tab) => !!tab.splitview);
  const result = invoke(boundary, target, "adoptTabGroup", [
    group,
    { tabIndex },
  ]);
  const after = target.openTabs;
  const members = membersOf(result, document, after);
  if (
    !isNativeRecord(result) ||
    !members ||
    members.length !== transfer.movingTabs.length ||
    members.some((tab, i) => !!tab.splitview !== splitSides[i]) ||
    !Array.isArray(after) ||
    after.length !== open.length + members.length ||
    after[tabIndex] !== members[0] ||
    !unitsMatch(result, members, document)
  ) {
    throw createTabsError(
      boundary,
      "FENNEVIA_FIREFOX_TAB_ADOPT_REJECTED",
      "firefox-tabs-drag",
      "window.gBrowser.adoptTabGroup",
    );
  }
  return members[transfer.movingTabs.indexOf(transfer.tab)];
}
