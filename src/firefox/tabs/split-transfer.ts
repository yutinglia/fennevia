// SPDX-License-Identifier: MPL-2.0
import type { FirefoxBridgeBoundary } from "../bridge-boundary.ts";
import type { FirefoxTabDragTransfer } from "./drag-coordinator.ts";
import { adoptGroup } from "./group-transfer.ts";
import { splitFor } from "./organization.ts";
import {
  asNativeTab,
  createTabsError,
  isFunction,
  isNativeRecord,
  type NativeRecord,
  type NativeTab,
} from "./support.ts";

type Adoption = {
  tabs: readonly NativeTab[];
  element: NativeRecord;
  method: "adoptSplitView" | "adoptTab";
  adopt: (...args: unknown[]) => unknown;
};

// Only resolve the native pair after the coordinator accepted a same-kind
// cross-window drop. A drag preview never learns about the other side.
export function adoptDraggedTabs(
  boundary: FirefoxBridgeBoundary,
  transfer: FirefoxTabDragTransfer,
  target: NativeRecord,
  targetDocument: unknown,
  tabIndex: number,
): NativeTab {
  if (transfer.operation === "move-group") {
    return adoptGroup(boundary, transfer, target, targetDocument, tabIndex);
  }
  const stale = () =>
    createTabsError(
      boundary,
      "FENNEVIA_FIREFOX_TAB_STALE",
      "firefox-tabs-drag",
      "tabs.dropDrag.source-tab",
    );
  const document = transfer.tab.ownerDocument;
  if (!isNativeRecord(document) || document === targetDocument) throw stale();
  const owner = document.defaultView;
  if (
    !isNativeRecord(owner) ||
    owner.document !== document ||
    !isNativeRecord(owner.gBrowser)
  )
    throw stale();
  const source = owner.gBrowser;
  const open = source.openTabs;
  if (!Array.isArray(open) || !open.includes(transfer.tab)) throw stale();
  const live = new Set<NativeTab>(open);
  const pending = new Set(transfer.movingTabs);
  const units: Adoption[] = [];
  // Check every required operation before moving even the first ordinary
  // tab. Adopting the panes separately would dissolve the source split.
  for (const tab of live) {
    if (!pending.has(tab)) continue;
    const split = splitFor(tab, document, live);
    if (tab.splitview && !split) throw stale();
    const tabs = split?.tabs ?? [tab];
    for (const member of tabs) {
      if (
        member.ownerDocument !== document ||
        asNativeTab(boundary, member).hasAttribute("pinned") !== transfer.pinned
      )
        throw stale();
      pending.delete(member);
    }
    const method = split ? "adoptSplitView" : "adoptTab";
    const adopt = target[method];
    if (!isFunction(adopt)) {
      throw createTabsError(
        boundary,
        "FENNEVIA_FIREFOX_TABS_CAPABILITY_MISSING",
        "firefox-tabs-drag",
        `window.gBrowser.${method}`,
      );
    }
    units.push({ tabs, element: split?.wrapper ?? tab, method, adopt });
  }
  if (pending.size || !transfer.movingTabs.includes(transfer.tab))
    throw stale();

  // Firefox 162 Tabbrowser.sys.mjs:4555 returns a new native wrapper and
  // selects the original active side. Adopt the selected unit last to avoid
  // extra source-window selection changes, retaining its intended position.
  let handle: NativeTab | undefined;
  const selected = units.find((unit) =>
    unit.tabs.some((tab) => tab === source.selectedTab),
  );
  const move = (unit: Adoption, index: number) => {
    const rejected = (cause?: unknown) =>
      createTabsError(
        boundary,
        "FENNEVIA_FIREFOX_TAB_ADOPT_REJECTED",
        "firefox-tabs-drag",
        `window.gBrowser.${unit.method}`,
        cause,
      );
    let result: unknown;
    try {
      result = Reflect.apply(unit.adopt, target, [
        unit.element,
        { tabIndex: index, selectTab: unit === selected },
      ]);
    } catch (cause) {
      throw rejected(cause);
    }
    const targetTabs = target.openTabs;
    const members =
      unit.method === "adoptSplitView" && isNativeRecord(result)
        ? result.tabs
        : [result];
    if (
      !Array.isArray(targetTabs) ||
      !Array.isArray(members) ||
      members.length !== unit.tabs.length ||
      members.some(
        (tab) =>
          !targetTabs.includes(tab) || tab.ownerDocument !== targetDocument,
      )
    ) {
      throw rejected();
    }
    if (
      unit.method === "adoptSplitView" &&
      splitFor(members[0], targetDocument, new Set(targetTabs))?.wrapper !==
        result
    )
      throw rejected();
    const side = unit.tabs.indexOf(transfer.tab);
    if (side >= 0) handle = asNativeTab(boundary, members[side]);
  };

  let selectedIndex = tabIndex;
  for (const unit of units) {
    if (unit === selected) {
      selectedIndex = tabIndex;
      continue;
    }
    move(unit, tabIndex);
    tabIndex += unit.tabs.length;
  }
  if (selected) move(selected, selectedIndex);
  if (!handle) throw stale();
  return handle;
}
