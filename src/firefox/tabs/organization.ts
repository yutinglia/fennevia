// SPDX-License-Identifier: MPL-2.0
import {
  isTabGroupColor,
  maximumTabGroupLabelLength,
  type TabGroupSnapshot,
  type TabSplitSnapshot,
} from "../../app/tab-state.ts";
import type { FirefoxBridgeBoundary } from "../bridge-boundary.ts";
import {
  createTabsError,
  isFunction,
  isOwnedElement,
  isNativeRecord,
  type NativeRecord,
  type NativeTab,
} from "./support.ts";

// Firefox 162: tab.mjs exposes the enclosing tab-group and split-view wrapper.
// The active tab can be inside both. Neither Firefox's persisted IDs nor a
// native wrapper are part of the ordinary snapshot.
function hasCollapseSetter(group: NativeRecord): boolean {
  const descriptor =
    Object.getOwnPropertyDescriptor(group, "collapsed") ??
    Object.getOwnPropertyDescriptor(
      Object.getPrototypeOf(group) ?? {},
      "collapsed",
    );
  return descriptor?.writable === true || isFunction(descriptor?.set);
}

export function splitFor(
  tab: NativeTab,
  document: unknown,
  open: ReadonlySet<NativeTab>,
) {
  const wrapper = tab.splitview;
  if (!isOwnedElement(wrapper, document, "tab-split-view-wrapper")) return;
  const pair = wrapper.tabs;
  // SplitViewTabChange can fire with only one child while Firefox is
  // dissolving a pair. Never offer actions on that intermediate state.
  if (
    !Array.isArray(pair) ||
    pair.length !== 2 ||
    pair[0] === pair[1] ||
    !pair.includes(tab) ||
    !pair.every(
      (member) =>
        open.has(member) &&
        member.ownerDocument === document &&
        member.splitview === wrapper,
    )
  ) {
    return;
  }
  return {
    wrapper,
    tabs: pair as readonly NativeTab[],
    side: (pair[0] === tab ? 0 : 1) as 0 | 1,
  };
}

export function insideNativeSplit(
  tabs: readonly NativeTab[],
  slot: number,
  document: unknown,
): boolean {
  const left = tabs[slot - 1];
  const right = tabs[slot];
  return (
    !!left?.splitview &&
    left.splitview === right?.splitview &&
    !!splitFor(left, document, new Set([left, right]))
  );
}

export function createTabOrganization(boundary: FirefoxBridgeBoundary) {
  const registry = boundary.createHandleRegistry<NativeRecord>("tab-unit");
  let active = new Set<string>();

  function project(
    tabs: readonly NativeTab[],
    document: unknown,
    selected: unknown,
    canEditGroups: () => boolean,
  ) {
    let editorAvailable: boolean | undefined;
    const open = new Set(tabs);
    const next = new Set<string>();
    const register = (wrapper: NativeRecord) => {
      const id = registry.register(wrapper);
      next.add(id);
      return id;
    };
    const result = tabs.map((tab) => {
      const snapshot: { group?: TabGroupSnapshot; split?: TabSplitSnapshot } =
        {};
      if (!isNativeRecord(document) || tab.ownerDocument !== document)
        return snapshot;
      const group = tab.group;
      if (
        isOwnedElement(group, document, "tab-group") &&
        isTabGroupColor(group.color) &&
        typeof group.collapsed === "boolean"
      ) {
        const isVisible = group.isTabVisibleInGroup;
        const canToggle = isFunction(isVisible) && hasCollapseSetter(group);
        editorAvailable ??= canEditGroups();
        const visible =
          !group.collapsed ||
          !canToggle ||
          selected === tab ||
          Reflect.apply(isVisible, group, [tab]) !== false;
        snapshot.group = Object.freeze({
          id: register(group),
          label:
            typeof group.label === "string"
              ? group.label.slice(0, maximumTabGroupLabelLength)
              : "",
          color: group.color,
          collapsed: group.collapsed,
          canAdd: isFunction(group.addTabs),
          canEdit: canToggle && editorAvailable,
          canToggle,
          visible,
        });
      }
      const split = splitFor(tab, document, open);
      if (split) {
        snapshot.split = Object.freeze({
          id: register(split.wrapper),
          side: split.side,
          active: selected === tab,
          canUnsplit: isFunction(split.wrapper.unsplitTabs),
        });
      }
      return snapshot;
    });
    for (const id of active) if (!next.has(id)) registry.release(id);
    active = next;
    return result;
  }

  function currentGroup(
    tab: NativeTab,
    document: unknown,
    expected?: TabGroupSnapshot,
  ) {
    const group = tab.group;
    if (
      !expected ||
      tab.ownerDocument !== document ||
      !isOwnedElement(group, document, "tab-group") ||
      registry.resolve(expected.id) !== group ||
      group.collapsed !== expected.collapsed
    ) {
      throw createTabsError(
        boundary,
        "FENNEVIA_FIREFOX_TAB_GROUP_STALE",
        "firefox-tabs-action",
        "MozTabbrowserTab.group",
      );
    }
    return group;
  }

  function addToGroup(tab: NativeTab, group: NativeRecord) {
    // Firefox 162 tabgroup.mjs addTabs also accepts foreign and pinned tabs.
    // This gesture is only for one ordinary tab in the current window.
    if (
      !isFunction(group.addTabs) ||
      tab.ownerDocument !== group.ownerDocument ||
      tab.group === group ||
      tab.splitview ||
      tab.hasAttribute("pinned") ||
      tab.hasAttribute("multiselected")
    ) {
      throw createTabsError(
        boundary,
        "FENNEVIA_FIREFOX_TAB_GROUP_STALE",
        "firefox-tabs-drag",
        "MozTabbrowserTab.group",
      );
    }
    try {
      group.addTabs([tab]);
      if (tab.group === group) return;
    } catch (cause) {
      throw createTabsError(
        boundary,
        "FENNEVIA_FIREFOX_TAB_GROUP_REJECTED",
        "firefox-tabs-drag",
        "MozTabbrowserTabGroup.addTabs",
        cause,
      );
    }
    throw createTabsError(
      boundary,
      "FENNEVIA_FIREFOX_TAB_GROUP_REJECTED",
      "firefox-tabs-drag",
      "MozTabbrowserTabGroup.addTabs",
    );
  }

  function toggleGroup(
    tab: NativeTab,
    document: unknown,
    expected?: TabGroupSnapshot,
  ) {
    const group = currentGroup(tab, document, expected);
    if (
      !expected?.canToggle ||
      !isFunction(group.isTabVisibleInGroup) ||
      !hasCollapseSetter(group)
    ) {
      throw createTabsError(
        boundary,
        "FENNEVIA_FIREFOX_TAB_GROUP_STALE",
        "firefox-tabs-action",
        "MozTabbrowserTab.group",
      );
    }
    try {
      if (
        Reflect.set(group, "collapsed", !expected.collapsed) &&
        group.collapsed === !expected.collapsed
      ) {
        return;
      }
    } catch (cause) {
      throw createTabsError(
        boundary,
        "FENNEVIA_FIREFOX_TAB_GROUP_REJECTED",
        "firefox-tabs-action",
        "MozTabbrowserTabGroup.collapsed",
        cause,
      );
    }
    throw createTabsError(
      boundary,
      "FENNEVIA_FIREFOX_TAB_GROUP_REJECTED",
      "firefox-tabs-action",
      "MozTabbrowserTabGroup.collapsed",
    );
  }

  function unsplit(
    tab: NativeTab,
    document: unknown,
    tabs: readonly NativeTab[],
    expected?: TabSplitSnapshot,
  ) {
    const split = splitFor(tab, document, new Set(tabs));
    if (
      !expected?.canUnsplit ||
      !split ||
      registry.resolve(expected.id) !== split.wrapper ||
      split.side !== expected.side ||
      !isFunction(split.wrapper.unsplitTabs)
    ) {
      throw createTabsError(
        boundary,
        "FENNEVIA_FIREFOX_TAB_SPLIT_STALE",
        "firefox-tabs-action",
        "MozTabbrowserTab.splitview",
      );
    }
    try {
      Reflect.apply(split.wrapper.unsplitTabs, split.wrapper, []);
      if (tab.splitview !== split.wrapper) return;
    } catch (cause) {
      throw createTabsError(
        boundary,
        "FENNEVIA_FIREFOX_TAB_UNSPLIT_REJECTED",
        "firefox-tabs-action",
        "MozTabSplitViewWrapper.unsplitTabs",
        cause,
      );
    }
    throw createTabsError(
      boundary,
      "FENNEVIA_FIREFOX_TAB_UNSPLIT_REJECTED",
      "firefox-tabs-action",
      "MozTabSplitViewWrapper.unsplitTabs",
    );
  }

  return {
    project,
    currentGroup,
    addToGroup,
    toggleGroup,
    unsplit,
    dispose() {
      active.clear();
      return registry.dispose();
    },
  };
}
