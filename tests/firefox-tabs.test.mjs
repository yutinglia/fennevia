import assert from "node:assert/strict";
import { test } from "bun:test";

import { createBrowserTabsStateAdapter } from "../src/app/tab-state.ts";
import {
  createFirefoxBridgeBoundary,
  isFirefoxBridgeError,
} from "../src/firefox/bridge-boundary.ts";
import {
  createFirefoxTabDragCoordinator,
  createFirefoxTabsBridge,
} from "../src/firefox/tabs.ts";

const BROWSER_URI = "chrome://browser/content/browser.xhtml";
let nextContextSequence = 0;
let nextDragSequence = 0;
const nativeTabOwners = new WeakMap();

function createTestDragCoordinator() {
  return createFirefoxTabDragCoordinator({
    createToken() {
      nextDragSequence += 1;
      return `tab-transfer-${String(nextDragSequence).padStart(8, "0")}`;
    },
  });
}

function createEventTarget() {
  const listeners = [];
  return {
    addEventListener(type, listener, options) {
      listeners.push({ listener, options, type });
    },
    dispatch(type, target, detail = undefined) {
      for (const record of listeners
        .filter((candidate) => candidate.type === type)
        .slice()) {
        record.listener({ detail, target, type });
      }
    },
    listenerCount() {
      return listeners.length;
    },
    removeEventListener(type, listener, options) {
      const index = listeners.findIndex(
        (candidate) =>
          candidate.type === type &&
          candidate.listener === listener &&
          candidate.options === options,
      );
      if (index !== -1) {
        listeners.splice(index, 1);
      }
    },
  };
}

function createTab(label, attributes = {}) {
  const values = new Map(Object.entries({ label, ...attributes }));
  const classes = new Set();
  return {
    classList: {
      add(...tokens) {
        for (const token of tokens) {
          classes.add(token);
        }
      },
      contains(token) {
        return classes.has(token);
      },
      remove(...tokens) {
        for (const token of tokens) {
          classes.delete(token);
        }
      },
    },
    closing: false,
    getAttribute(name) {
      return values.get(name) ?? "";
    },
    hasAttribute(name) {
      return values.has(name);
    },
    removeAttribute(name) {
      values.delete(name);
    },
    setAttribute(name, value) {
      values.set(name, String(value));
    },
    toggleMuteAudio() {
      if (values.has("muted")) {
        values.delete("muted");
        return;
      }
      values.set("muted", "true");
      values.delete("soundplaying");
    },
    get userContextId() {
      return values.has("usercontextid")
        ? Number.parseInt(values.get("usercontextid"), 10)
        : 0;
    },
  };
}

function createNativeWindow({ privateWindow = false } = {}) {
  const tabContainer = createEventTarget();
  const gBrowserEvents = createEventTarget();
  const tabs = [
    createTab("First", {
      image: "chrome://branding/content/icon32.png",
    }),
    createTab("Second", {
      image: "data:image/svg+xml,<svg></svg>",
    }),
  ];
  let selectedTab = tabs[0];
  selectedTab.setAttribute("selected", "true");
  let lastMultiSelectedTab = selectedTab;
  let lockClearMultiSelection = false;
  let openTabsReads = 0;
  const actionCalls = [];
  const selectedBrowser = { webNavigation: {} };
  const gBrowser = {
    ...gBrowserEvents,
    actionCalls,
    addTrustedTab(uri, options) {
      options.triggeringPrincipal ??= { testPrincipal: true };
      actionCalls.push(["addTrustedTab", uri, options]);
      const tab = createTab("New Tab");
      tab.ownerDocument = window.document;
      tabs.push(tab);
      nativeTabOwners.set(tab, { gBrowser: this, tabContainer, tabs });
      tabContainer.dispatch("TabOpen", tab, {});
      if (!options?.inBackground) {
        this.selectedTab = tab;
      }
      return tab;
    },
    adoptSplitView(split, options) {
      actionCalls.push(["adoptSplitView", split, options]);
      const active = split.ownerDocument.defaultView.gBrowser.selectedTab;
      const members = split.tabs.map((tab, side) =>
        this.adoptTab(tab, {
          selectTab: options.selectTab && active === tab,
          tabIndex: options.tabIndex + side,
        }),
      );
      const wrapper = {
        ...split,
        ownerDocument: window.document,
        tabs: members,
      };
      split.isConnected = false;
      for (const tab of members) tab.splitview = wrapper;
      tabContainer.dispatch("SplitViewCreated", wrapper);
      return wrapper;
    },
    adoptTab(tab, options) {
      actionCalls.push(["adoptTab", tab, options]);
      const source = nativeTabOwners.get(tab);
      if (!source || source.gBrowser === this) {
        return null;
      }
      const sourceIndex = source.tabs.indexOf(tab);
      if (sourceIndex < 0) {
        return null;
      }
      source.tabs.splice(sourceIndex, 1);
      source.tabContainer.dispatch("TabClose", tab, {});
      const targetIndex = Math.min(Math.max(options.tabIndex, 0), tabs.length);
      tab.ownerDocument = window.document;
      tabs.splice(targetIndex, 0, tab);
      nativeTabOwners.set(tab, { gBrowser: this, tabContainer, tabs });
      tabContainer.dispatch("TabOpen", tab, {});
      if (options.selectTab) {
        this.selectedTab = tab;
      }
      return tab;
    },
    moveNativeTab(tab, index) {
      const oldIndex = tabs.indexOf(tab);
      tabs.splice(oldIndex, 1);
      tabs.splice(index, 0, tab);
      tabContainer.dispatch("TabMove", tab, {
        currentIndex: index,
        previousIndex: oldIndex,
      });
    },
    moveTabTo(tab, options) {
      actionCalls.push(["moveTabTo", tab, options]);
      const from = tabs.indexOf(tab);
      const to = options.tabIndex;
      if (from === to) return;
      if (tab.splitview) {
        const pair = tab.splitview.tabs;
        tabs.splice(tabs.indexOf(pair[0]), pair.length);
        tabs.splice(to, 0, ...pair);
        tabContainer.dispatch("TabMove", tab, {});
        return;
      }
      const neighbor = tabs[to]?.splitview;
      this.moveNativeTab(
        tab,
        neighbor ? tabs.indexOf(neighbor.tabs[from < to ? 1 : 0]) : to,
      );
    },
    pinTab(tab) {
      actionCalls.push(["pinTab", tab]);
      if (tab.hasAttribute("pinned")) {
        return;
      }
      tab.setAttribute("pinned", "true");
      const oldIndex = tabs.indexOf(tab);
      tabs.splice(oldIndex, 1);
      const pinnedCount = tabs.filter((candidate) =>
        candidate.hasAttribute("pinned"),
      ).length;
      tabs.splice(pinnedCount, 0, tab);
      tabContainer.dispatch("TabMove", tab, {});
      tabContainer.dispatch("TabPinned", tab, {});
    },
    removeTab(tab, options) {
      options.skipPermitUnload ??= false;
      actionCalls.push(["removeTab", tab, options]);
      const index = tabs.indexOf(tab);
      if (index === -1 || tab.blockClose) {
        return;
      }
      if (tabs.length === 1) {
        this.addTrustedTab("about:newtab", { inBackground: true });
      }
      if (selectedTab === tab) {
        this.selectedTab =
          tabs[index + 1] ??
          tabs[index - 1] ??
          tabs.find((item) => item !== tab);
      }
      tab.closing = true;
      tabContainer.dispatch("TabClose", tab, {});
      tabs.splice(tabs.indexOf(tab), 1);
    },
    replaceTabWithWindow(tab, options) {
      actionCalls.push(["replaceTabWithWindow", tab, options]);
      const index = tabs.indexOf(tab);
      if (index < 0 || tabs.length === 1) {
        return null;
      }
      tabs.splice(index, 1);
      tabContainer.dispatch("TabClose", tab, {});
      nativeTabOwners.delete(tab);
      return { detachedTab: tab };
    },
    selectedBrowser,
    tabContainer,
    translateTabContextMenu() {
      actionCalls.push(["translateTabContextMenu"]);
      tabContextMenu.translated = true;
    },
    unpinTab(tab) {
      actionCalls.push(["unpinTab", tab]);
      if (!tab.hasAttribute("pinned")) {
        return;
      }
      tab.removeAttribute("pinned");
      const oldIndex = tabs.indexOf(tab);
      tabs.splice(oldIndex, 1);
      const pinnedCount = tabs.filter((candidate) =>
        candidate.hasAttribute("pinned"),
      ).length;
      tabs.splice(pinnedCount, 0, tab);
      tabContainer.dispatch("TabMove", tab, {});
      tabContainer.dispatch("TabUnpinned", tab, {});
    },
    addToMultiSelectedTabs(tab) {
      actionCalls.push(["addToMultiSelectedTabs", tab]);
      tab.setAttribute("multiselected", "true");
      lastMultiSelectedTab = tab;
      this.finishMultiSelectChange();
    },
    removeFromMultiSelectedTabs(tab) {
      actionCalls.push(["removeFromMultiSelectedTabs", tab]);
      tab.removeAttribute("multiselected");
      this.finishMultiSelectChange();
    },
    addRangeToMultiSelectedTabs(anchor, target) {
      actionCalls.push(["addRangeToMultiSelectedTabs", anchor, target]);
      const open = tabs.filter((tab) => !tab.closing);
      const start = open.indexOf(anchor);
      const end = open.indexOf(target);
      if (start < 0 || end < 0) {
        return;
      }
      const from = Math.min(start, end);
      const to = Math.max(start, end);
      for (let index = from; index <= to; index += 1) {
        open[index].setAttribute("multiselected", "true");
      }
      lastMultiSelectedTab = target;
      this.finishMultiSelectChange();
    },
    clearMultiSelectedTabs() {
      actionCalls.push(["clearMultiSelectedTabs"]);
      for (const tab of tabs) {
        tab.removeAttribute("multiselected");
      }
      this.finishMultiSelectChange();
    },
    finishMultiSelectChange() {
      if (selectedTab && !selectedTab.hasAttribute("multiselected")) {
        selectedTab.setAttribute("multiselected", "true");
      }
      tabContainer.dispatch("TabMultiSelect", tabContainer);
    },
    lockClearMultiSelectionOnce() {
      actionCalls.push(["lockClearMultiSelectionOnce"]);
      lockClearMultiSelection = true;
    },
    unlockClearMultiSelection() {
      actionCalls.push(["unlockClearMultiSelection"]);
      lockClearMultiSelection = false;
    },
    pinMultiSelectedTabs() {
      actionCalls.push(["pinMultiSelectedTabs"]);
      for (const tab of this.selectedTabs) {
        if (!tab.hasAttribute("pinned")) {
          this.pinTab(tab);
        }
      }
    },
    unpinMultiSelectedTabs() {
      actionCalls.push(["unpinMultiSelectedTabs"]);
      for (const tab of this.selectedTabs) {
        if (tab.hasAttribute("pinned")) {
          this.unpinTab(tab);
        }
      }
    },
    removeMultiSelectedTabs() {
      actionCalls.push(["removeMultiSelectedTabs"]);
      for (const tab of this.selectedTabs.slice()) {
        this.removeTab(tab, { animate: true, isUserTriggered: true });
      }
    },
    toggleMuteAudioOnMultiSelectedTabs(tab) {
      actionCalls.push(["toggleMuteAudioOnMultiSelectedTabs", tab]);
      for (const selected of this.selectedTabs) {
        selected.toggleMuteAudio();
      }
    },
    replaceTabsWithWindow(tab, options) {
      actionCalls.push(["replaceTabsWithWindow", tab, options]);
      const moving = this.selectedTabs.filter(
        (candidate) =>
          candidate.hasAttribute("pinned") === tab.hasAttribute("pinned"),
      );
      if (moving.length === 0 || moving.length >= tabs.length) {
        return null;
      }
      const detachedTabs = [];
      for (const mover of moving.slice()) {
        const index = tabs.indexOf(mover);
        if (index < 0) {
          continue;
        }
        tabs.splice(index, 1);
        tabContainer.dispatch("TabClose", mover, {});
        nativeTabOwners.delete(mover);
        detachedTabs.push(mover);
      }
      return { detachedTabs };
    },
    updateAttribute(tab, name, value) {
      if (value === undefined) {
        tab.removeAttribute(name);
      } else {
        tab.setAttribute(name, value);
      }
      tabContainer.dispatch("TabAttrModified", tab, { changed: [name] });
    },
  };
  Object.defineProperties(gBrowser, {
    lastMultiSelectedTab: {
      configurable: true,
      get() {
        return lastMultiSelectedTab;
      },
      set(tab) {
        lastMultiSelectedTab = tab;
      },
    },
    openTabs: {
      configurable: true,
      get() {
        openTabsReads += 1;
        return tabs.filter((tab) => !tab.closing);
      },
    },
    selectedTab: {
      configurable: true,
      get() {
        return selectedTab;
      },
      set(tab) {
        const previousTab = selectedTab;
        if (!lockClearMultiSelection) {
          for (const item of tabs) {
            item.removeAttribute("multiselected");
          }
        }
        lockClearMultiSelection = false;
        if (previousTab && previousTab !== tab) {
          previousTab.removeAttribute("selected");
        }
        selectedTab = tab;
        if (tab) {
          tab.setAttribute("selected", "true");
        }
        if (tab && tab !== previousTab) {
          tabContainer.dispatch("TabSelect", tab, { previousTab });
        }
      },
    },
    selectedTabs: {
      configurable: true,
      get() {
        const selected = tabs.filter(
          (tab) => !tab.closing && tab.hasAttribute("multiselected"),
        );
        if (
          selectedTab &&
          !selected.includes(selectedTab) &&
          !selectedTab.closing
        ) {
          selected.push(selectedTab);
        }
        return selected.sort(
          (left, right) => tabs.indexOf(left) - tabs.indexOf(right),
        );
      },
    },
    tabs: {
      configurable: true,
      get() {
        return tabs.slice();
      },
    },
  });
  for (const tab of tabs) {
    nativeTabOwners.set(tab, { gBrowser, tabContainer, tabs });
  }

  const tabContextMenu = {
    ...createEventTarget(),
    hidePopup() {
      this.dispatch("popuphidden", this);
    },
    id: "tabContextMenu",
    moveTo(screenX, screenY) {
      actionCalls.push(["moveTabContextMenu"]);
      this.lastMoveTo = [screenX, screenY];
    },
    openPopup(triggerNode, position, x, y, isContextMenu) {
      actionCalls.push(["openTabContextMenu"]);
      this.lastOpenPopup = [triggerNode, position, x, y, isContextMenu];
      this.triggerNode = triggerNode;
      this.dispatch("popupshown", this);
    },
  };
  const window = {
    BROWSER_NEW_TAB_URL: privateWindow
      ? "about:privatebrowsing"
      : "about:newtab",
    document: {
      defaultView: null,
      documentURI: BROWSER_URI,
      getElementById(id) {
        return id === "tabContextMenu" ? tabContextMenu : null;
      },
    },
    gBrowser,
  };
  window.document.defaultView = window;
  for (const tab of tabs) tab.ownerDocument = window.document;
  return {
    gBrowser,
    getOpenTabsReadCount: () => openTabsReads,
    tabContainer,
    tabContextMenu,
    tabs,
    window,
  };
}

function createController(
  native,
  errors = [],
  moduleLoader,
  handoffOverrides = {},
  dragOptions = {},
) {
  const contextId = `window-00000000-0000-4000-8000-${String(
    ++nextContextSequence,
  ).padStart(12, "0")}`;
  const boundary = createFirefoxBridgeBoundary({
    buildId: "20260810162159",
    contextId,
    firefoxVersion: "153.0.4",
    window: native.window,
    windowKind: native.window.BROWSER_NEW_TAB_URL.includes("private")
      ? "private"
      : "normal",
  });
  const handoffCalls = [];
  const dragCoordinator =
    dragOptions.dragCoordinator ?? createTestDragCoordinator();
  const controller = createFirefoxTabsBridge({
    beginNativePopupHandoff(panelId) {
      handoffCalls.push(["begin", panelId]);
      return handoffOverrides.begin?.(panelId) ?? true;
    },
    boundary,
    dragCoordinator,
    endNativePopupHandoff(panelId) {
      handoffCalls.push(["end", panelId]);
      handoffOverrides.end?.(panelId);
    },
    isTabDetachAllowed() {
      return dragOptions.detachAllowed ?? true;
    },
    ...(moduleLoader === undefined ? {} : { moduleLoader }),
    onError(error) {
      errors.push(error);
    },
    window: native.window,
  });
  return { boundary, controller, dragCoordinator, handoffCalls };
}

function disposePair(pair) {
  pair.controller.dispose();
  pair.boundary.dispose();
}

test("initial snapshots preserve native order with stable opaque IDs and safe fields", () => {
  const native = createNativeWindow();
  const pair = createController(native);
  try {
    const snapshot = pair.controller.tabs.snapshot();
    assert.deepEqual(
      snapshot.map(({ faviconUrl, loading, pinned, selected, title }) => ({
        faviconUrl,
        loading,
        pinned,
        selected,
        title,
      })),
      [
        {
          faviconUrl: "chrome://branding/content/icon32.png",
          loading: false,
          pinned: false,
          selected: true,
          title: "First",
        },
        {
          faviconUrl: undefined,
          loading: false,
          pinned: false,
          selected: false,
          title: "Second",
        },
      ],
    );
    assert.ok(snapshot.every(Object.isFrozen));
    assert.ok(Object.isFrozen(snapshot));
    assert.equal(new Set(snapshot.map((tab) => tab.id)).size, 2);
    assert.doesNotMatch(
      JSON.stringify(snapshot),
      /gBrowser|closing|blockClose/u,
    );
    assert.ok(
      pair.controller
        .assertRequiredCapabilities()
        .every((capability) => capability.available),
    );
  } finally {
    disposePair(pair);
  }
});

test("native multiselection is published by the tab container after the active tab joins", () => {
  const native = createNativeWindow();
  const pair = createController(native);
  try {
    const tabs = pair.controller.tabs;
    const changes = [];
    tabs.subscribe((event) => changes.push(event));
    native.tabs[1].setAttribute("multiselected", "true");
    native.gBrowser.finishMultiSelectChange();
    assert.equal(changes.length, 1);
    assert.deepEqual(
      changes[0].tabs.map((tab) => tab.multiselected),
      [true, true],
    );
    native.gBrowser.finishMultiSelectChange();
    assert.equal(changes.length, 1);
  } finally {
    disposePair(pair);
  }
});

test("only a live single tab can be dropped on a local group, without expanding it", () => {
  const native = createNativeWindow();
  const { group } = organizeTabs(native);
  const moving = native.gBrowser.addTrustedTab("about:blank", {
    inBackground: true,
  });
  group.collapsed = true;
  const pair = createController(native);
  const { tabs } = pair.controller;
  try {
    const [member, , source] = tabs.snapshot();
    assert.equal(member.group.canEdit, false);
    assert.equal(member.group.canAdd, false);
    assert.throws(() => tabs.openGroupEditor(member.id, {}), /GROUP_STALE/u);
    let calls = 0;
    group.addTabs = ([tab]) => {
      calls++;
      assert.equal(tab, moving);
      tab.group = group;
    };
    native.tabContainer.dispatch("TabGroupUpdate", group);
    assert.equal(tabs.snapshot()[0].group.canAdd, true);
    const reject = () => {
      tabs.beginDrag(source.id);
      assert.throws(() => tabs.dropInGroup(member.id), /GROUP_STALE/u);
      assert.equal(tabs.inspectDrag(), null);
    };
    moving.setAttribute("pinned", "true");
    reject();
    moving.removeAttribute("pinned");
    moving.splitview = {};
    reject();
    moving.splitview = null;
    moving.setAttribute("multiselected", "true");
    reject();
    moving.removeAttribute("multiselected");
    native.tabs[0].group = { ...group };
    reject();
    native.tabs[0].group = group;
    assert.equal(calls, 0);
    tabs.beginDrag(source.id);
    assert.deepEqual(tabs.dropInGroup(member.id), {
      index: 2,
      kind: "moved",
      tabId: source.id,
    });
    assert.equal(tabs.snapshot()[2].group.id, member.group.id);
    assert.equal(group.collapsed, true);
    assert.equal(tabs.inspectDrag(), null);
    reject();
    assert.equal(calls, 1);
    delete moving.group;
    group.addTabs = () => {};
    tabs.beginDrag(source.id);
    assert.throws(() => tabs.dropInGroup(member.id), /GROUP_REJECTED/u);
    assert.equal(tabs.inspectDrag(), null);
  } finally {
    disposePair(pair);
  }
});

test("a foreign group cannot consume a drag from another window", () => {
  const drag = { dragCoordinator: createTestDragCoordinator() };
  const source = createController(
    createNativeWindow(),
    [],
    undefined,
    {},
    drag,
  );
  const target = createNativeWindow();
  const { group } = organizeTabs(target);
  group.addTabs = () => assert.fail("unexpected adoption");
  const receiver = createController(target, [], undefined, {}, drag);
  try {
    const sender = source.controller.tabs;
    const id = sender.beginDrag(sender.snapshot()[0].id);
    const tabs = receiver.controller.tabs;
    assert.throws(
      () => tabs.dropInGroup(tabs.snapshot()[0].id),
      /DRAG_UNAVAILABLE/u,
    );
    assert.equal(sender.inspectDrag().id, id);
    assert.equal(
      sender.endDrag(id, { cancelled: true, screenX: 0, screenY: 0 }),
      "cancelled",
    );
  } finally {
    disposePair(source);
    disposePair(receiver);
  }
});

function organizeTabs(native) {
  const ownerDocument = native.window.document;
  const group = {
    ownerDocument,
    localName: "tab-group",
    isConnected: true,
    id: "firefox-group-id",
    color: "cyan",
    label: "G".repeat(100),
    collapsed: false,
    isTabVisibleInGroup(tab) {
      return (
        !this.collapsed ||
        native.gBrowser.selectedTab === tab ||
        tab.hasAttribute("multiselected") ||
        tab.splitview?.tabs.includes(native.gBrowser.selectedTab) === true
      );
    },
  };
  const split = {
    ownerDocument,
    localName: "tab-split-view-wrapper",
    isConnected: true,
    splitViewId: "firefox-split-id",
    tabs: native.tabs.slice(),
    unsplitTabs() {
      for (const tab of this.tabs) tab.splitview = null;
    },
  };
  for (const tab of native.tabs)
    Object.assign(tab, { ownerDocument, group, splitview: split });
  return { group, split };
}

test("native group and split events maintain opaque units, active side and collapsed visibility", () => {
  const native = createNativeWindow();
  const pair = createController(native);
  const tabs = pair.controller.tabs;
  try {
    const { group, split } = organizeTabs(native);
    native.tabContainer.dispatch("TabGrouped", group);
    const [first, second] = tabs.snapshot();
    assert.equal(first.group.id, second.group.id);
    assert.notEqual(first.group.id, first.split.id);
    assert.equal(first.group.label.length, 80);
    assert.equal(first.group.color, "cyan");
    assert.ok(first.group.canToggle && first.split.canUnsplit);
    assert.ok(Object.isFrozen(first.group) && Object.isFrozen(first.split));
    assert.doesNotMatch(
      JSON.stringify(tabs.snapshot()),
      /firefox-(group|split)-id/u,
    );
    assert.deepEqual(second.split, { ...first.split, side: 1, active: false });
    assert.equal(first.split.side, 0);
    assert.equal(first.split.active, true);

    group.label = "";
    group.color = "red";
    native.tabContainer.dispatch("TabGroupUpdate", group);
    assert.deepEqual(tabs.snapshot()[0].group, {
      ...first.group,
      color: "red",
      label: "",
    });
    tabs.toggleGroup(second.id);
    assert.equal(group.collapsed, true);
    assert.ok(
      tabs.snapshot().every((tab) => tab.group.visible && tab.group.collapsed),
    );
    tabs.select(second.id);
    assert.deepEqual(
      tabs.snapshot().map((tab) => tab.split.active),
      [false, true],
    );
    split.tabs.reverse();
    native.tabContainer.dispatch("SplitViewTabChange", split);
    assert.deepEqual(
      tabs.snapshot().map((tab) => tab.split.side),
      [1, 0],
    );
    tabs.unsplit(first.id);
    assert.ok(tabs.snapshot().every((tab) => !tab.split));
    assert.deepEqual(
      tabs.snapshot().map((tab) => tab.group.visible),
      [false, true],
    );
    tabs.toggleGroup(second.id);
    assert.ok(
      tabs.snapshot().every((tab) => tab.group.visible && !tab.group.collapsed),
    );
    group.collapsed = true;
    native.tabContainer.dispatch("TabGroupCollapse", group);
    assert.equal(tabs.snapshot()[0].group.visible, false);
    native.tabs[0].group = null;
    native.tabContainer.dispatch("TabUngrouped", group);
    assert.equal(tabs.snapshot()[0].group, undefined);
    assert.equal(tabs.snapshot()[1].group.id, first.group.id);
  } finally {
    disposePair(pair);
  }
});

test("tab organization rejects replaced, foreign or incomplete units and keeps unsupported groups visible", () => {
  const native = createNativeWindow({ privateWindow: true });
  const { group, split } = organizeTabs(native);
  const pair = createController(native);
  const tabs = pair.controller.tabs;
  try {
    const [{ id }] = tabs.snapshot();
    native.tabs[0].group = { ...group };
    assert.throws(
      () => tabs.toggleGroup(id),
      /FENNEVIA_FIREFOX_TAB_GROUP_STALE/u,
    );
    assert.equal(native.tabs[0].group.collapsed, false);
    split.ownerDocument = {};
    assert.throws(() => tabs.unsplit(id), /FENNEVIA_FIREFOX_TAB_SPLIT_STALE/u);
    group.collapsed = true;
    delete group.isTabVisibleInGroup;
    native.tabContainer.dispatch("TabGroupUpdate", group);
    assert.equal(tabs.snapshot()[1].group.canToggle, false);
    assert.equal(tabs.snapshot()[1].group.visible, true);
    assert.ok(tabs.snapshot().every((tab) => !tab.split));
    split.ownerDocument = native.window.document;
    split.tabs.pop();
    native.tabContainer.dispatch("SplitViewTabChange", split);
    assert.ok(tabs.snapshot().every((tab) => !tab.split));
    split.tabs.push(native.tabs[1]);
    delete split.unsplitTabs;
    native.tabContainer.dispatch("SplitViewCreated", split);
    assert.equal(tabs.snapshot()[0].split.canUnsplit, false);
    assert.throws(() => tabs.unsplit(id), /FENNEVIA_FIREFOX_TAB_SPLIT_STALE/u);
  } finally {
    disposePair(pair);
  }
});

test("native rejection of group or split changes preserves the existing snapshot", () => {
  const native = createNativeWindow();
  const { group, split } = organizeTabs(native);
  Object.defineProperty(group, "collapsed", {
    get: () => false,
    set() {
      throw new Error("refused");
    },
  });
  split.unsplitTabs = () => {};
  const pair = createController(native);
  const tabs = pair.controller.tabs;
  try {
    const before = tabs.snapshot();
    const [{ id }] = before;
    assert.throws(
      () => tabs.toggleGroup(id),
      (error) =>
        isFirefoxBridgeError(error) &&
        error.fenneviaCode === "FENNEVIA_FIREFOX_TAB_GROUP_REJECTED",
    );
    assert.throws(
      () => tabs.unsplit(id),
      (error) =>
        isFirefoxBridgeError(error) &&
        error.fenneviaCode === "FENNEVIA_FIREFOX_TAB_UNSPLIT_REJECTED",
    );
    assert.strictEqual(tabs.snapshot(), before);
  } finally {
    disposePair(pair);
  }
});

test("one native restore burst publishes one ordered snapshot and cannot outlive disposal", async () => {
  const native = createNativeWindow();
  Object.assign(native.window, createEventTarget(), { queueMicrotask });
  const pair = createController(native);
  const events = [];
  try {
    pair.controller.tabs.subscribe((event) => events.push(event));
    native.window.dispatch("SSWindowStateBusy", native.window);
    for (let i = 0; i < 20; i++)
      native.gBrowser.addTrustedTab("about:blank", { inBackground: true });
    assert.equal(events.length, 0);
    await Promise.resolve();
    assert.equal(events.length, 1);
    assert.equal(events[0].tabs.length, 22);
    native.window.dispatch("SSWindowStateBusy", {});
    native.gBrowser.addTrustedTab("about:blank", { inBackground: true });
    assert.equal(events.length, 2);
    native.window.dispatch("SSWindowStateBusy", native.window);
    native.gBrowser.addTrustedTab("about:blank", { inBackground: true });
    pair.controller.dispose();
    await Promise.resolve();
    assert.equal(events.length, 2);
    assert.equal(native.window.listenerCount(), 0);
  } finally {
    disposePair(pair);
  }
});

test("native events synchronize title, favicon fallback, loading, selection, pinning, and order", () => {
  const native = createNativeWindow();
  const pair = createController(native);
  const events = [];
  try {
    pair.controller.tabs.subscribe((event) => events.push(event));
    const initial = pair.controller.tabs.snapshot();
    const firstId = initial[0].id;
    const secondId = initial[1].id;
    const secondNativeTab = native.tabs[1];
    const readsBeforeIrrelevantEvent = native.getOpenTabsReadCount();

    native.gBrowser.updateAttribute(native.tabs[0], "fadein", "true");
    assert.equal(native.getOpenTabsReadCount(), readsBeforeIrrelevantEvent);
    native.tabContainer.dispatch("TabAttrModified", native.tabs[0], {
      changed: [42],
    });
    assert.ok(native.getOpenTabsReadCount() > readsBeforeIrrelevantEvent);
    native.gBrowser.updateAttribute(native.tabs[0], "label", "Renamed");
    native.gBrowser.updateAttribute(
      native.tabs[0],
      "image",
      "data:image/png;base64,AA==",
    );
    native.gBrowser.updateAttribute(native.tabs[0], "busy", "true");
    native.gBrowser.selectedTab = secondNativeTab;
    native.gBrowser.moveNativeTab(secondNativeTab, 0);
    native.gBrowser.pinTab(secondNativeTab);

    const updated = pair.controller.tabs.snapshot();
    assert.deepEqual(
      updated.map((tab) => tab.id),
      [secondId, firstId],
    );
    assert.equal(updated[0].selected, true);
    assert.equal(updated[0].pinned, true);
    assert.equal(updated[1].title, "Renamed");
    assert.equal(updated[1].loading, true);
    assert.equal(updated[1].faviconUrl, "data:image/png;base64,AA==");
    assert.ok(events.length >= 6);
    assert.ok(events.every(Object.isFrozen));
    assert.ok(
      events.every(
        (event) => event.type === "snapshot" && Object.isFrozen(event.tabs),
      ),
    );
  } finally {
    disposePair(pair);
  }
});

test("plain opens and attribute changes read only the affected row and keep other snapshots stable", () => {
  const native = createNativeWindow();
  const pair = createController(native);
  const tabs = pair.controller.tabs;
  try {
    const [first, second] = tabs.snapshot();
    const original = native.tabs[0].getAttribute;
    let unrelatedReads = 0;
    native.tabs[0].getAttribute = function (name) {
      unrelatedReads++;
      return original.call(this, name);
    };
    const revisions = [];
    tabs.subscribe((event) => revisions.push(event.revision));
    native.gBrowser.updateAttribute(native.tabs[1], "busy", "true");
    const changed = tabs.snapshot();
    assert.strictEqual(changed[0], first);
    assert.notStrictEqual(changed[1], second);
    assert.equal(changed[1].loading, true);
    native.gBrowser.updateAttribute(native.tabs[1], "busy", "true");
    assert.strictEqual(tabs.snapshot(), changed);
    for (let i = 0; i < 20; i++)
      native.gBrowser.addTrustedTab("about:newtab", { inBackground: true });
    assert.equal(unrelatedReads, 0);
    assert.equal(revisions.length, 21);
    assert.equal(tabs.snapshot().length, 22);
    assert.strictEqual(tabs.snapshot()[1], changed[1]);
    assert.ok(Object.isFrozen(tabs.snapshot()));
    assert.ok(tabs.snapshot().every(Object.isFrozen));
  } finally {
    disposePair(pair);
  }
});

function countLabelReads(tab) {
  const original = tab.getAttribute;
  let reads = 0;
  tab.getAttribute = function (name) {
    if (name === "label") reads++;
    return original.call(this, name);
  };
  return () => reads;
}

for (const update of [
  "selection only",
  "previous label",
  "foreground label",
  "background label",
]) {
  test(`plain shell selection publishes one complete snapshot with ${update}`, () => {
    const native = createNativeWindow();
    const background = native.gBrowser.addTrustedTab("about:blank", {
      inBackground: true,
    });
    const pair = createController(native);
    const { tabs } = pair.controller;
    const { tabContainer } = native;
    const notify = ({ target, detail }) => {
      for (const tab of [detail.previousTab, target])
        tabContainer.dispatch("TabAttrModified", tab, {
          changed: ["selected"],
        });
      if (update === "previous label")
        native.gBrowser.updateAttribute(
          detail.previousTab,
          "label",
          "Previous",
        );
      if (update === "foreground label")
        native.gBrowser.updateAttribute(target, "label", "Foreground");
      if (update === "background label")
        native.gBrowser.updateAttribute(background, "label", "Background");
    };
    tabContainer.addEventListener("TabSelect", notify);
    try {
      const [first, second, other] = tabs.snapshot();
      const reads = countLabelReads(background);
      const events = [];
      tabs.subscribe((event) => events.push(event));
      tabs.select(second.id);
      const result = tabs.snapshot();
      assert.equal(events.length, 1);
      assert.strictEqual(events[0].tabs, result);
      assert.deepEqual(
        result.map((tab) => tab.selected),
        [false, true, false],
      );
      assert.equal(
        result[0].title,
        update === "previous label" ? "Previous" : first.title,
      );
      assert.equal(
        result[1].title,
        update === "foreground label" ? "Foreground" : second.title,
      );
      if (update === "background label") {
        assert.equal(result[2].title, "Background");
      } else {
        assert.equal(reads(), 0);
        assert.strictEqual(result[2], other);
      }
    } finally {
      tabContainer.removeEventListener("TabSelect", notify);
      disposePair(pair);
    }
  });
}

test("selected attributes after a native switch read just their target unless selection changes", () => {
  const native = createNativeWindow();
  native.gBrowser.addTrustedTab("about:blank", { inBackground: true });
  const pair = createController(native);
  const { tabs } = pair.controller;
  const [old, current, other] = native.tabs;
  const notify = (tab, changed = ["selected"]) =>
    native.tabContainer.dispatch("TabAttrModified", tab, { changed });
  try {
    const reads = native.tabs.map(countLabelReads);
    const counts = () => reads.map((read) => read());
    native.gBrowser.selectedTab = current;
    const switched = tabs.snapshot();
    assert.deepEqual(counts(), [1, 1, 0]);
    notify(old);
    assert.deepEqual(counts(), [2, 1, 0]);
    notify(current);
    assert.deepEqual(counts(), [2, 2, 0]);
    assert.strictEqual(tabs.snapshot(), switched);

    current.setAttribute("label", "Changed");
    notify(current, ["selected", "label"]);
    assert.equal(tabs.snapshot()[1].title, "Changed");
    // A selection notification can be the first sign of a new active tab.
    Object.defineProperty(native.gBrowser, "selectedTab", { value: other });
    notify(current);
    assert.deepEqual(
      tabs.snapshot().map((tab) => tab.selected),
      [false, false, true],
    );
  } finally {
    disposePair(pair);
  }
});

test("native TabSelect refreshes all rows when previousTab is missing or stale", () => {
  const native = createNativeWindow();
  const background = native.gBrowser.addTrustedTab("about:blank", {
    inBackground: true,
  });
  const pair = createController(native);
  const [first, second] = native.tabs;
  try {
    for (const [selected, detail, title] of [
      [second, {}, "Missing"],
      [first, { previousTab: background }, "Stale"],
    ]) {
      background.setAttribute("label", title);
      Object.defineProperty(native.gBrowser, "selectedTab", {
        value: selected,
      });
      native.tabContainer.dispatch("TabSelect", selected, detail);
      const rows = pair.controller.tabs.snapshot();
      assert.equal(rows[2].title, title);
      assert.deepEqual(
        rows.map((row) => row.selected),
        native.tabs.map((tab) => tab === selected),
      );
    }
  } finally {
    disposePair(pair);
  }
});

test("a synchronous native selection burst reads background labels only once", () => {
  const native = createNativeWindow();
  const background = native.gBrowser.addTrustedTab("about:blank", {
    inBackground: true,
  });
  native.gBrowser.addToMultiSelectedTabs(native.tabs[1]);
  const pair = createController(native);
  const tabs = pair.controller.tabs;
  const { tabContainer } = native;
  // Emit the related notifications while the original selectedTab setter
  // is still dispatching TabSelect, after the bridge received that event.
  const notifySelection = ({ target, detail }) => {
    for (const tab of [detail.previousTab, target]) {
      tabContainer.dispatch("TabAttrModified", tab, { changed: ["selected"] });
    }
    tabContainer.dispatch("TabMultiSelect", tabContainer);
  };
  tabContainer.addEventListener("TabSelect", notifySelection);
  try {
    const [, second, other] = tabs.snapshot();
    const reads = countLabelReads(background);
    const events = [];
    tabs.subscribe((event) => events.push(event));
    tabs.select(second.id);
    assert.equal(native.gBrowser.selectedTab, native.tabs[1]);
    assert.equal(events.length, 1);
    assert.deepEqual(
      events[0].tabs.map((tab) => tab.selected),
      [false, true, false],
    );
    assert.ok(events[0].tabs.every((tab) => !tab.multiselected));
    assert.strictEqual(tabs.snapshot()[2], other);
    assert.equal(reads(), 1);
  } finally {
    tabContainer.removeEventListener("TabSelect", notifySelection);
    disposePair(pair);
  }
});

test("a delayed TabMultiSelect confirms a plain switch without projecting the same rows twice", async () => {
  const native = createNativeWindow();
  const background = native.gBrowser.addTrustedTab("about:blank", {
    inBackground: true,
  });
  const pair = createController(native);
  const { tabs } = pair.controller;
  const { tabContainer } = native;
  try {
    const events = [];
    tabs.subscribe((event) => events.push(event));
    const reads = countLabelReads(background);
    tabs.select(tabs.snapshot()[1].id);
    native.gBrowser.updateAttribute(background, "label", "Updated");
    const switched = tabs.snapshot();
    const before = reads();
    // Firefox 162 finishes selection after the selectedTab setter returns.
    await Promise.resolve();
    tabContainer.dispatch("TabMultiSelect", tabContainer);
    assert.equal(reads(), before);
    assert.strictEqual(tabs.snapshot(), switched);
    assert.equal(tabs.snapshot()[2].title, "Updated");
    assert.equal(events.length, 2);

    background.setAttribute("multiselected", "true");
    native.gBrowser.finishMultiSelectChange();
    assert.deepEqual(
      tabs.snapshot().map((tab) => !!tab.multiselected),
      [false, true, true],
    );
    for (const tab of native.tabs) tab.removeAttribute("multiselected");
    tabContainer.dispatch("TabMultiSelect", tabContainer);
    assert.ok(tabs.snapshot().every((tab) => !tab.multiselected));
    assert.equal(events.length, 4);
  } finally {
    disposePair(pair);
  }
});

test("TabMultiSelect falls back for changed native order, selection, groups and split panes", () => {
  const native = createNativeWindow();
  const pair = createController(native);
  const { tabs } = pair.controller;
  const notify = () =>
    native.tabContainer.dispatch("TabMultiSelect", native.tabContainer);
  try {
    const [first, second] = tabs.snapshot();
    native.tabs.reverse();
    native.tabs[0].setAttribute("label", "Moved");
    notify();
    assert.deepEqual(
      tabs.snapshot().map((tab) => tab.id),
      [second.id, first.id],
    );
    assert.equal(tabs.snapshot()[0].title, "Moved");
    Object.defineProperty(native.gBrowser, "selectedTab", {
      value: native.tabs[0],
    });
    notify();
    assert.equal(tabs.snapshot()[0].selected, true);
    native.tabs[0].setAttribute("pinned", "true");
    notify();
    assert.equal(tabs.snapshot()[0].pinned, true);
    native.tabs[0].removeAttribute("pinned");
    notify();

    const { group } = organizeTabs(native);
    for (const tab of native.tabs) tab.group = null;
    notify();
    assert.equal(tabs.snapshot()[0].split.active, true);
    for (const tab of native.tabs) tab.splitview = null;
    notify();
    assert.ok(tabs.snapshot().every((tab) => !tab.split));
    for (const tab of native.tabs) tab.group = group;
    group.collapsed = true;
    notify();
    assert.equal(tabs.snapshot()[1].group.visible, false);
    for (const tab of native.tabs) tab.group = null;
    notify();
    assert.ok(tabs.snapshot().every((tab) => !tab.group && !tab.split));
  } finally {
    disposePair(pair);
  }
});

test("TabMultiSelect still rejects malformed or duplicate native tabs", () => {
  for (const code of [
    "FENNEVIA_FIREFOX_TAB_SHAPE_INVALID",
    "FENNEVIA_FIREFOX_TAB_ORDER_INVALID",
  ]) {
    const native = createNativeWindow();
    const errors = [];
    const pair = createController(native, errors);
    try {
      if (code === "FENNEVIA_FIREFOX_TAB_SHAPE_INVALID")
        native.tabs[1].hasAttribute = undefined;
      else native.tabs[1] = native.tabs[0];
      native.tabContainer.dispatch("TabMultiSelect", native.tabContainer);
      assert.equal(pair.controller.snapshot().failed, true);
      assert.deepEqual(
        errors.map((error) => error.fenneviaCode),
        [code],
      );
    } finally {
      disposePair(pair);
    }
  }
});

for (const mode of ["missing", "delayed"]) {
  test(`selection publishes immediately when TabSelect is ${mode}`, async () => {
    const native = createNativeWindow();
    const pair = createController(native);
    const tabs = pair.controller.tabs;
    const { dispatch } = native.tabContainer;
    const events = [];
    let pending;
    native.tabContainer.dispatch = (type, target, detail) => {
      if (type !== "TabSelect") return dispatch(type, target, detail);
      if (mode === "delayed") pending = () => dispatch(type, target, detail);
    };
    try {
      tabs.subscribe((event) => events.push(event));
      tabs.select(tabs.snapshot()[1].id);
      const selected = tabs.snapshot();
      assert.equal(native.gBrowser.selectedTab, native.tabs[1]);
      assert.deepEqual(
        selected.map((tab) => tab.selected),
        [false, true],
      );
      assert.equal(events.length, 1);
      assert.strictEqual(events[0].tabs, selected);
      if (mode === "delayed") {
        await Promise.resolve();
        pending();
        assert.strictEqual(tabs.snapshot(), selected);
        assert.equal(events.length, 1);
      }
    } finally {
      native.tabContainer.dispatch = dispatch;
      disposePair(pair);
    }
  });
}

test("a synchronous native redirection keeps the actual selection on rejection", () => {
  const native = createNativeWindow();
  const third = native.gBrowser.addTrustedTab("about:blank", {
    inBackground: true,
  });
  const pair = createController(native);
  const tabs = pair.controller.tabs;
  const redirect = ({ target }) => {
    if (target === native.tabs[1]) native.gBrowser.selectedTab = third;
  };
  native.tabContainer.addEventListener("TabSelect", redirect);
  try {
    assert.throws(
      () => tabs.select(tabs.snapshot()[1].id),
      /FENNEVIA_FIREFOX_TAB_SELECT_REJECTED/u,
    );
    assert.equal(native.gBrowser.selectedTab, third);
    assert.equal(tabs.snapshot()[2].selected, true);
  } finally {
    native.tabContainer.removeEventListener("TabSelect", redirect);
    disposePair(pair);
  }
});

test("a rejected selection does not suppress later native events", () => {
  const native = createNativeWindow();
  const pair = createController(native);
  const tabs = pair.controller.tabs;
  try {
    const property = Object.getOwnPropertyDescriptor(
      native.gBrowser,
      "selectedTab",
    );
    Object.defineProperty(native.gBrowser, "selectedTab", {
      ...property,
      set() {},
    });
    assert.throws(
      () => tabs.select(tabs.snapshot()[1].id),
      /FENNEVIA_FIREFOX_TAB_SELECT_REJECTED/u,
    );
    Object.defineProperty(native.gBrowser, "selectedTab", property);
    native.gBrowser.selectedTab = native.tabs[1];
    assert.equal(tabs.snapshot()[1].selected, true);
  } finally {
    disposePair(pair);
  }
});

function withSelectionFocus(run) {
  const native = createNativeWindow();
  const { window, gBrowser } = native;
  gBrowser.tabpanels = {};
  Object.assign(window, createEventTarget(), {
    Services: { focus: { activeWindow: window } },
    gURLBar: { focused: false },
  });
  window.document.activeElement = gBrowser.selectedBrowser;
  gBrowser.selectedBrowser.hasAttribute = () => false;
  const errors = [];
  const pair = createController(native, errors);
  const { tabs } = pair.controller;
  const select = (index, notify) =>
    tabs.select(tabs.snapshot()[index].id, notify);
  const calls = [];
  const callback = (...args) => calls.push(args);
  const switched = (tab = gBrowser.selectedTab, target = gBrowser.tabpanels) =>
    gBrowser.dispatch("TabSwitched", target, { tab });
  const initial = pair.boundary.snapshot().subscriptionCount;
  const idle = () =>
    assert.equal(pair.boundary.snapshot().subscriptionCount, initial);
  try {
    run({ native, pair, select, calls, callback, switched, idle, errors });
  } finally {
    disposePair(pair);
    assert.equal(window.listenerCount(), 0);
    assert.equal(gBrowser.listenerCount(), 0);
  }
}

test("only an opted-in keyboard switch notifies once, without exposing the native event", () => {
  withSelectionFocus(({ native, select, calls, callback, switched, idle }) => {
    assert.equal(select(1), undefined);
    assert.equal(select(1, callback), undefined);
    idle();
    const stale = select(0, callback);
    const cancel = select(1, callback);
    stale();
    switched(native.tabs[0]);
    switched(native.tabs[1], native.gBrowser);
    switched(native.tabs[1], native.tabContainer);
    assert.deepEqual(calls, []);
    switched();
    idle();
    switched();
    cancel();
    assert.deepEqual(calls, [[]]);

    Object.defineProperty(native.gBrowser, "selectedTab", { set() {} });
    assert.throws(
      () => select(0, callback),
      /FENNEVIA_FIREFOX_TAB_SELECT_REJECTED/u,
    );
    idle();
  });
});

test("keyboard focus restoration yields to native focus and inactive windows", () => {
  for (const reason of [
    "dialog",
    "chrome",
    "urlbar",
    "inactive",
    "missing focus manager",
    "different tab",
  ]) {
    withSelectionFocus(
      ({ native, select, calls, callback, switched, idle }) => {
        const { window, gBrowser } = native;
        select(1, callback);
        if (reason === "dialog")
          gBrowser.selectedBrowser.hasAttribute = (name) =>
            name === "tabDialogShowing";
        if (reason === "chrome") window.document.activeElement = {};
        if (reason === "urlbar") window.gURLBar.focused = true;
        if (reason === "inactive") window.Services.focus.activeWindow = {};
        if (reason === "missing focus manager") delete window.Services.focus;
        if (reason === "different tab")
          Object.defineProperty(gBrowser, "selectedTab", {
            value: native.tabs[0],
          });
        switched(native.tabs[1]);
        assert.deepEqual(calls, [], reason);
        idle();
      },
    );
  }
});

test("keyboard selection stops watching on later input, cancellation, switch, close or disposal", () => {
  for (const reason of [
    "keydown",
    "pointerdown",
    "dragstart",
    "deactivate",
    "cancel",
    "switch",
    "close",
    "dispose",
  ]) {
    withSelectionFocus(
      ({ native, pair, select, calls, callback, switched, idle }) => {
        const { window, gBrowser } = native;
        const cancel = select(1, callback);
        const target = native.tabs[1];
        if (reason === "cancel") cancel();
        else if (reason === "switch") gBrowser.selectedTab = native.tabs[0];
        else if (reason === "close")
          native.tabContainer.dispatch("TabClose", target);
        else if (reason === "dispose") pair.controller.dispose();
        else window.dispatch(reason, window);
        switched(target);
        assert.deepEqual(calls, [], reason);
        if (reason === "dispose") assert.equal(window.listenerCount(), 0);
        else idle();
      },
    );
  }
});

test("failed focus registration and callbacks release every temporary listener", () => {
  withSelectionFocus(({ native, select, switched, idle, errors }) => {
    const { window } = native;
    const fail = () => {
      throw new Error("private details");
    };
    select(1, fail);
    switched();
    idle();
    const add = window.addEventListener;
    window.addEventListener = (type, ...args) => {
      if (type === "dragstart") fail();
      add(type, ...args);
    };
    select(0, fail);
    idle();
    assert.equal(errors.length, 2);
    for (const error of errors) {
      assert.equal(error.fenneviaCode, "FENNEVIA_FIREFOX_TAB_FOCUS_FAILED");
      assert.doesNotMatch(JSON.stringify(error), /private details/u);
    }
  });
});

test("closing a plain background tab releases its ID without rereading surviving labels", () => {
  const native = createNativeWindow();
  const last = native.gBrowser.addTrustedTab("about:blank", {
    inBackground: true,
  });
  const pair = createController(native);
  const tabs = pair.controller.tabs;
  try {
    const [first, closed, third] = tabs.snapshot();
    const firstReads = countLabelReads(native.tabs[0]);
    const lastReads = countLabelReads(last);
    native.gBrowser.removeTab(native.tabs[1], { animate: false });
    assert.equal(tabs.snapshot().length, 2);
    assert.strictEqual(tabs.snapshot()[0], first);
    assert.strictEqual(tabs.snapshot()[1], third);
    assert.throws(
      () => tabs.select(closed.id),
      /FENNEVIA_FIREFOX_HANDLE_STALE/u,
    );
    assert.equal(firstReads(), 0);
    assert.equal(lastReads(), 0);
  } finally {
    disposePair(pair);
  }
});

test("a background TabClose with reordered survivors refreshes their native state", () => {
  const native = createNativeWindow();
  const last = native.gBrowser.addTrustedTab("about:blank", {
    inBackground: true,
  });
  const pair = createController(native);
  const tabs = pair.controller.tabs;
  try {
    const [first, closed, third] = tabs.snapshot();
    const reads = countLabelReads(last);
    // The bridge sees the new order for the first time at TabClose.
    native.tabs.reverse();
    last.setAttribute("label", "Updated");
    native.gBrowser.removeTab(native.tabs[1], { animate: false });
    assert.deepEqual(
      tabs.snapshot().map((tab) => tab.id),
      [third.id, first.id],
    );
    assert.equal(tabs.snapshot()[0].title, "Updated");
    assert.equal(tabs.snapshot()[1].selected, true);
    assert.ok(reads() > 0);
    assert.throws(
      () => tabs.select(closed.id),
      /FENNEVIA_FIREFOX_HANDLE_STALE/u,
    );
  } finally {
    disposePair(pair);
  }
});

test("closing and reordering reuse unchanged rows at their new indices", () => {
  const native = createNativeWindow();
  const pair = createController(native);
  const tabs = pair.controller.tabs;
  try {
    const last = native.gBrowser.addTrustedTab("about:newtab", {
      inBackground: true,
    });
    const [first, second, third] = tabs.snapshot();
    native.gBrowser.moveNativeTab(last, 1);
    assert.strictEqual(tabs.snapshot()[2], second);
    assert.strictEqual(tabs.snapshot()[1], third);
    native.gBrowser.removeTab(last, { animate: false });
    assert.strictEqual(tabs.snapshot()[0], first);
    assert.strictEqual(tabs.snapshot()[1], second);
    assert.equal(tabs.snapshot().length, 2);
  } finally {
    disposePair(pair);
  }
});

test("an attribute event falls back to full reconciliation on reorder, selection or split changes", () => {
  const native = createNativeWindow();
  const pair = createController(native);
  const tabs = pair.controller.tabs;
  try {
    const [first, second] = tabs.snapshot();
    native.tabs.reverse();
    native.gBrowser.updateAttribute(native.tabs[1], "busy", "true");
    assert.deepEqual(
      tabs.snapshot().map((tab) => tab.id),
      [second.id, first.id],
    );
    native.tabs[0].setAttribute("multiselected", "true");
    native.gBrowser.updateAttribute(native.tabs[1], "multiselected", "true");
    assert.ok(tabs.snapshot().every((tab) => tab.multiselected));
    const { split } = organizeTabs(native);
    native.gBrowser.updateAttribute(native.tabs[1], "attention", "true");
    assert.ok(tabs.snapshot().every((tab) => tab.split && tab.group));
    split.unsplitTabs();
    for (const tab of native.tabs) tab.group = null;
    native.gBrowser.updateAttribute(native.tabs[1], "attention", undefined);
    assert.ok(tabs.snapshot().every((tab) => !tab.split && !tab.group));
  } finally {
    disposePair(pair);
  }
});

test("malformed native attribute details enter the typed event-failure path", () => {
  const native = createNativeWindow();
  const errors = [];
  const pair = createController(native, errors);
  try {
    const detail = {};
    Object.defineProperty(detail, "changed", {
      get() {
        throw new Error("private event value C:\\private");
      },
    });

    assert.doesNotThrow(() => {
      native.tabContainer.dispatch("TabAttrModified", native.tabs[0], detail);
    });
    assert.equal(pair.controller.snapshot().failed, true);
    assert.equal(errors.length, 1);
    assert.equal(errors[0].fenneviaCode, "FENNEVIA_FIREFOX_TABS_EVENT_FAILED");
    assert.equal(errors[0].fenneviaPhase, "firefox-tabs-event");
    assert.equal(
      errors[0].fenneviaSymbol,
      "window.gBrowser.tabContainer.TabAttrModified",
    );
    assert.doesNotMatch(
      `${errors[0].message}${JSON.stringify(errors[0])}`,
      /private|[A-Za-z]:\\/u,
    );
  } finally {
    disposePair(pair);
  }
});

test("bridge actions synchronize both directions and reject stale or foreign IDs", () => {
  const firstNative = createNativeWindow();
  const secondNative = createNativeWindow({ privateWindow: true });
  const first = createController(firstNative);
  const second = createController(secondNative);
  try {
    const foreignId = second.controller.tabs.snapshot()[0].id;
    assert.throws(
      () => first.controller.tabs.select(foreignId),
      (error) =>
        isFirefoxBridgeError(error) &&
        error.fenneviaCode === "FENNEVIA_FIREFOX_HANDLE_CONTEXT_MISMATCH",
    );

    const openedId = first.controller.tabs.open({ selected: false });
    assert.equal(first.controller.tabs.snapshot().at(-1).id, openedId);
    assert.equal(firstNative.gBrowser.actionCalls.at(-1)[2].inBackground, true);
    assert.equal(
      firstNative.gBrowser.actionCalls.at(-1)[2].relatedToCurrent,
      undefined,
    );
    assert.equal(
      firstNative.gBrowser.actionCalls.at(-1)[2].triggeringPrincipal
        .testPrincipal,
      true,
    );
    assert.equal(
      Object.isFrozen(firstNative.gBrowser.actionCalls.at(-1)[2]),
      false,
    );
    first.controller.tabs.select(openedId);
    assert.equal(
      first.controller.tabs.snapshot().find((tab) => tab.id === openedId)
        .selected,
      true,
    );
    first.controller.tabs.pin(openedId);
    assert.equal(first.controller.tabs.snapshot()[0].id, openedId);
    assert.equal(first.controller.tabs.snapshot()[0].pinned, true);
    first.controller.tabs.unpin(openedId);
    assert.equal(
      first.controller.tabs.snapshot().find((tab) => tab.id === openedId)
        .pinned,
      false,
    );
    first.controller.tabs.close(openedId);
    const removeCall = firstNative.gBrowser.actionCalls.findLast(
      ([action]) => action === "removeTab",
    );
    assert.equal(removeCall[2].skipPermitUnload, false);
    assert.equal(Object.isFrozen(removeCall[2]), false);
    assert.equal(
      first.controller.tabs.snapshot().some((tab) => tab.id === openedId),
      false,
    );
    assert.throws(
      () => first.controller.tabs.close(openedId),
      (error) =>
        isFirefoxBridgeError(error) &&
        error.fenneviaCode === "FENNEVIA_FIREFOX_HANDLE_STALE",
    );
  } finally {
    disposePair(first);
    disposePair(second);
  }
});

test("relatedToCurrent reaches addTrustedTab and invalid open options fail closed", () => {
  const native = createNativeWindow();
  const pair = createController(native);
  try {
    const relatedId = pair.controller.tabs.open({
      relatedToCurrent: true,
      selected: true,
    });
    const relatedCall = native.gBrowser.actionCalls.findLast(
      ([action]) => action === "addTrustedTab",
    );
    assert.equal(pair.controller.tabs.snapshot().at(-1).id, relatedId);
    assert.equal(relatedCall[2].inBackground, false);
    assert.equal(relatedCall[2].relatedToCurrent, true);
    assert.equal(Object.isFrozen(relatedCall[2]), false);

    const backgroundRelatedId = pair.controller.tabs.open({
      relatedToCurrent: true,
      selected: false,
    });
    const backgroundCall = native.gBrowser.actionCalls.findLast(
      ([action]) => action === "addTrustedTab",
    );
    assert.equal(
      pair.controller.tabs.snapshot().at(-1).id,
      backgroundRelatedId,
    );
    assert.equal(backgroundCall[2].inBackground, true);
    assert.equal(backgroundCall[2].relatedToCurrent, true);

    const defaultId = pair.controller.tabs.open();
    const defaultCall = native.gBrowser.actionCalls.findLast(
      ([action]) => action === "addTrustedTab",
    );
    assert.equal(pair.controller.tabs.snapshot().at(-1).id, defaultId);
    assert.equal(defaultCall[2].inBackground, false);
    assert.equal(defaultCall[2].relatedToCurrent, undefined);

    assert.throws(
      () => pair.controller.tabs.open({ selected: "yes" }),
      (error) =>
        isFirefoxBridgeError(error) &&
        error.fenneviaCode === "FENNEVIA_FIREFOX_TAB_OPEN_OPTIONS_INVALID" &&
        error.fenneviaPhase === "firefox-tabs-action" &&
        error.fenneviaSymbol === "tabs.open.options",
    );
    assert.throws(
      () => pair.controller.tabs.open({ relatedToCurrent: 1 }),
      (error) =>
        isFirefoxBridgeError(error) &&
        error.fenneviaCode === "FENNEVIA_FIREFOX_TAB_OPEN_OPTIONS_INVALID",
    );
    assert.throws(
      () =>
        pair.controller.tabs.open({
          relatedToCurrent: true,
          selected: true,
          url: "about:newtab",
        }),
      (error) =>
        isFirefoxBridgeError(error) &&
        error.fenneviaCode === "FENNEVIA_FIREFOX_TAB_OPEN_OPTIONS_INVALID",
    );
  } finally {
    disposePair(pair);
  }
});

test("selected close, last-tab replacement, and rapid lifecycle remain ordered", () => {
  const native = createNativeWindow();
  const pair = createController(native);
  try {
    const [first, second] = pair.controller.tabs.snapshot();
    pair.controller.tabs.close(first.id);
    let snapshot = pair.controller.tabs.snapshot();
    assert.deepEqual(
      snapshot.map((tab) => tab.id),
      [second.id],
    );
    assert.equal(snapshot[0].selected, true);

    const replacementId = pair.controller.tabs.open();
    pair.controller.tabs.close(replacementId);
    pair.controller.tabs.close(second.id);
    snapshot = pair.controller.tabs.snapshot();
    assert.equal(snapshot.length, 1);
    assert.equal(snapshot[0].selected, true);
    assert.notEqual(snapshot[0].id, replacementId);
    assert.notEqual(snapshot[0].id, second.id);
  } finally {
    disposePair(pair);
  }
});

test("disposal removes listeners, clears mappings, and prevents callbacks", () => {
  const native = createNativeWindow();
  const pair = createController(native);
  let callbackCount = 0;
  const staleId = pair.controller.tabs.snapshot()[0].id;
  pair.controller.tabs.subscribe(() => {
    callbackCount += 1;
  });
  assert.equal(native.tabContainer.listenerCount(), 21);
  assert.equal(native.gBrowser.listenerCount(), 2);
  assert.equal(native.tabContextMenu.listenerCount(), 2);

  assert.equal(pair.controller.dispose(), true);
  assert.equal(pair.controller.dispose(), false);
  assert.equal(native.tabContainer.listenerCount(), 0);
  assert.equal(native.gBrowser.listenerCount(), 0);
  assert.equal(native.tabContextMenu.listenerCount(), 0);
  native.gBrowser.updateAttribute(native.tabs[0], "label", "After dispose");
  assert.equal(callbackCount, 0);
  assert.deepEqual(pair.controller.snapshot(), {
    disposed: true,
    failed: false,
    revision: 1,
    subscriberCount: 0,
    tabCount: 0,
  });
  assert.throws(
    () => pair.controller.tabs.select(staleId),
    /FENNEVIA_FIREFOX_TABS_DISPOSED/u,
  );
  pair.boundary.dispose();
});

test("missing required tabs capabilities fail with typed current-build diagnostics", () => {
  const native = createNativeWindow();
  native.gBrowser.unpinTab = undefined;
  const boundary = createFirefoxBridgeBoundary({
    buildId: "20260810162159",
    contextId: "window-00000000-0000-4000-8000-999999999999",
    firefoxVersion: "153.0.4",
    window: native.window,
    windowKind: "normal",
  });
  try {
    assert.throws(
      () =>
        createFirefoxTabsBridge({
          beginNativePopupHandoff() {
            return true;
          },
          boundary,
          dragCoordinator: createTestDragCoordinator(),
          endNativePopupHandoff() {},
          isTabDetachAllowed() {
            return true;
          },
          onError() {},
          window: native.window,
        }),
      (error) =>
        isFirefoxBridgeError(error) &&
        error.fenneviaCode === "FENNEVIA_FIREFOX_TABS_CAPABILITY_MISSING" &&
        error.fenneviaSymbol === "window.gBrowser.unpinTab" &&
        error.fenneviaBuildId === "20260810162159",
    );
  } finally {
    boundary.dispose();
  }
});

test("missing tab context-menu translation fails before the native popup opens", () => {
  const native = createNativeWindow();
  native.gBrowser.translateTabContextMenu = undefined;
  const boundary = createFirefoxBridgeBoundary({
    buildId: "20260810162159",
    contextId: "window-00000000-0000-4000-8000-888888888888",
    firefoxVersion: "153.0.4",
    window: native.window,
    windowKind: "normal",
  });
  try {
    assert.throws(
      () =>
        createFirefoxTabsBridge({
          beginNativePopupHandoff() {
            return true;
          },
          boundary,
          dragCoordinator: createTestDragCoordinator(),
          endNativePopupHandoff() {},
          isTabDetachAllowed() {
            return true;
          },
          onError() {},
          window: native.window,
        }),
      (error) =>
        isFirefoxBridgeError(error) &&
        error.fenneviaCode === "FENNEVIA_FIREFOX_TABS_CAPABILITY_MISSING" &&
        error.fenneviaSymbol === "window.gBrowser.translateTabContextMenu" &&
        error.fenneviaBuildId === "20260810162159",
    );
    assert.equal(
      native.gBrowser.actionCalls.some(
        ([action]) => action === "openTabContextMenu",
      ),
      false,
    );
  } finally {
    boundary.dispose();
  }
});

test("subscriber failures are reported without exposing tab data or blocking peers", () => {
  const native = createNativeWindow();
  const errors = [];
  const pair = createController(native, errors);
  let healthySubscriberCount = 0;
  try {
    pair.controller.tabs.subscribe(() => {
      throw new Error("private title and local path C:\\private");
    });
    pair.controller.tabs.subscribe(() => {
      healthySubscriberCount += 1;
    });
    native.gBrowser.updateAttribute(native.tabs[0], "label", "Secret title");

    assert.equal(healthySubscriberCount, 1);
    assert.equal(errors.length, 1);
    assert.equal(
      errors[0].fenneviaCode,
      "FENNEVIA_FIREFOX_TABS_SUBSCRIBER_FAILED",
    );
    assert.equal(JSON.stringify(errors[0]), "{}");
    assert.doesNotMatch(
      `${errors[0].message}${JSON.stringify(errors[0])}`,
      /Secret title|private|[A-Za-z]:\\/u,
    );
  } finally {
    disposePair(pair);
  }
});

test("audio, sharing, crash, picture-in-picture, and container fields reconcile from native attributes", () => {
  const identities = new Map([
    [1, { color: "blue", name: "Personal" }],
    [2, { color: "turquoise", name: "Work" }],
  ]);
  const native = createNativeWindow();
  const pair = createController(native, [], (uri) => {
    assert.equal(
      uri,
      "resource://gre/modules/ContextualIdentityService.sys.mjs",
    );
    return {
      ContextualIdentityService: {
        getPublicIdentityFromId(userContextId) {
          return identities.get(userContextId) ?? null;
        },
      },
    };
  });
  try {
    native.gBrowser.updateAttribute(native.tabs[0], "soundplaying", "true");
    native.gBrowser.updateAttribute(native.tabs[0], "attention", "true");
    native.gBrowser.updateAttribute(native.tabs[0], "pictureinpicture", "true");
    native.gBrowser.updateAttribute(native.tabs[0], "sharing", "microphone");
    native.gBrowser.updateAttribute(native.tabs[0], "usercontextid", "1");
    native.tabs[0].setAttribute("crashed", "true");
    native.gBrowser.dispatch("oop-browser-crashed", native.tabs[0], {
      isTopFrame: true,
    });
    let snapshot = pair.controller.tabs.snapshot();
    assert.equal(snapshot[0].audio, "playing");
    assert.equal(snapshot[0].attention, true);
    assert.equal(snapshot[0].crashed, true);
    assert.equal(snapshot[0].pictureInPicture, true);
    assert.equal(snapshot[0].sharing, "microphone");
    assert.deepEqual(snapshot[0].container, {
      color: "blue",
      label: "Personal",
    });

    native.tabs[0].removeAttribute("crashed");
    native.tabContainer.dispatch("TabRemotenessChange", native.tabs[0], {});
    assert.equal(pair.controller.tabs.snapshot()[0].crashed, undefined);

    native.gBrowser.updateAttribute(native.tabs[0], "muted", "true");
    snapshot = pair.controller.tabs.snapshot();
    assert.equal(snapshot[0].audio, "muted");

    native.tabs[0].removeAttribute("muted");
    native.tabs[0].removeAttribute("soundplaying");
    native.gBrowser.updateAttribute(
      native.tabs[0],
      "activemedia-blocked",
      "true",
    );
    snapshot = pair.controller.tabs.snapshot();
    assert.equal(snapshot[0].audio, "blocked");

    native.gBrowser.updateAttribute(native.tabs[0], "sharing", "camera");
    assert.equal(pair.controller.tabs.snapshot()[0].sharing, "camera");
    native.gBrowser.updateAttribute(native.tabs[0], "sharing", "screen");
    assert.equal(pair.controller.tabs.snapshot()[0].sharing, "screen");
    native.gBrowser.updateAttribute(native.tabs[0], "sharing", "unknown");
    assert.equal(pair.controller.tabs.snapshot()[0].sharing, undefined);

    native.gBrowser.updateAttribute(native.tabs[1], "usercontextid", "2");
    snapshot = pair.controller.tabs.snapshot();
    assert.equal(snapshot[1].container.color, "cyan");
    assert.equal(snapshot[1].container.label, "Work");
    assert.doesNotMatch(
      JSON.stringify(snapshot),
      /userContextId|usercontextid/u,
    );
  } finally {
    disposePair(pair);
  }
});

test("native identity classes preserve container color when the optional label service fails", () => {
  const native = createNativeWindow();
  native.tabs[0].setAttribute("usercontextid", "1");
  native.tabs[0].classList.add("identity-color-blue");
  const pair = createController(native, [], () => {
    throw new Error("identity module missing");
  });
  try {
    const snapshot = pair.controller.tabs.snapshot();
    assert.deepEqual(snapshot[0].container, {
      color: "blue",
      label: "Container",
    });
    assert.ok(
      pair.controller
        .assertRequiredCapabilities()
        .every((capability) => capability.available),
    );
  } finally {
    disposePair(pair);
  }
});

test("container state stays omitted when neither service nor native color class is available", () => {
  const native = createNativeWindow();
  native.tabs[0].setAttribute("usercontextid", "1");
  const pair = createController(native, [], () => {
    throw new Error("identity module missing");
  });
  try {
    assert.equal(pair.controller.tabs.snapshot()[0].container, undefined);
  } finally {
    disposePair(pair);
  }
});

test("move, mute, and native context-menu handoff stay inside the bridge", () => {
  const native = createNativeWindow();
  const errors = [];
  const pair = createController(native, errors);
  const events = [];
  try {
    pair.controller.tabs.subscribe((event) => events.push(event));
    const [firstId, secondId] = pair.controller.tabs
      .snapshot()
      .map((tab) => tab.id);
    pair.controller.tabs.move(secondId, 0);
    assert.equal(pair.controller.tabs.snapshot()[0].id, secondId);
    assert.equal(native.gBrowser.actionCalls.at(-1)[0], "moveTabTo");
    assert.equal(native.gBrowser.actionCalls.at(-1)[2].isUserTriggered, true);
    assert.equal(native.gBrowser.actionCalls.at(-1)[2].tabIndex, 0);

    native.gBrowser.updateAttribute(native.tabs[0], "soundplaying", "true");
    pair.controller.tabs.toggleMute(secondId);
    assert.equal(pair.controller.tabs.snapshot()[0].audio, "muted");

    pair.controller.tabs.openContextMenu(firstId, { screenX: 24, screenY: 48 });
    assert.equal(native.tabContextMenu.translated, true);
    assert.equal(native.tabContextMenu.triggerNode, native.tabs[1]);
    assert.deepEqual(native.tabContextMenu.lastMoveTo, [24, 48]);
    assert.deepEqual(
      native.gBrowser.actionCalls.slice(-3).map((call) => call[0]),
      ["translateTabContextMenu", "openTabContextMenu", "moveTabContextMenu"],
    );
    assert.deepEqual(pair.handoffCalls, [["begin", "tabContextMenu"]]);
    assert.deepEqual(
      events
        .filter((event) => event.type === "context-menu")
        .map((event) => event.open),
      [true],
    );

    native.tabContextMenu.hidePopup();
    assert.deepEqual(pair.handoffCalls, [
      ["begin", "tabContextMenu"],
      ["end", "tabContextMenu"],
    ]);
    assert.deepEqual(
      events
        .filter((event) => event.type === "context-menu")
        .map((event) => event.open),
      [true, false],
    );
    assert.equal(errors.length, 0);

    assert.throws(
      () => pair.controller.tabs.move(firstId, -1),
      /FENNEVIA_FIREFOX_TAB_MOVE_INDEX_INVALID/u,
    );
    assert.throws(
      () =>
        pair.controller.tabs.openContextMenu(firstId, {
          screenX: Number.NaN,
          screenY: 1,
        }),
      /FENNEVIA_FIREFOX_TAB_CONTEXT_MENU_POINT_INVALID/u,
    );
  } finally {
    disposePair(pair);
  }
});

test("local drags move past a complete split and move either side as one native unit", () => {
  const native = createNativeWindow();
  const { split } = organizeTabs(native);
  const other = native.gBrowser.addTrustedTab("about:newtab", {
    inBackground: true,
  });
  native.gBrowser.moveNativeTab(other, 0);
  const pair = createController(native);
  try {
    const tabs = pair.controller.tabs;
    const ids = () => tabs.snapshot().map((tab) => tab.id);
    const [x, a, b] = ids();
    for (const [handle, target, actual, expected] of [
      [x, 1, 2, [a, b, x]],
      [x, 1, 0, [x, a, b]],
      [b, 0, 1, [a, b, x]],
      [a, 2, 1, [x, a, b]],
    ]) {
      const dragId = tabs.beginDrag(handle);
      assert.deepEqual(tabs.dropDrag(target), {
        kind: "moved",
        tabId: handle,
        index: actual,
      });
      assert.equal(
        tabs.endDrag(dragId, { cancelled: false, screenX: 0, screenY: 0 }),
        "consumed",
      );
      assert.deepEqual(ids(), expected);
      assert.equal(tabs.snapshot().filter((tab) => tab.split).length, 2);
    }
    const moved = native.gBrowser.actionCalls.filter(
      ([name]) => name === "moveTabTo",
    );
    assert.deepEqual(
      moved.map(([, tab]) => tab),
      [other, other, split.tabs[0], split.tabs[0]],
    );
  } finally {
    disposePair(pair);
  }
});

test("multiselection moves a split once, even if only its second side is selected", () => {
  const native = createNativeWindow();
  const { split } = organizeTabs(native);
  for (let i = 0; i < 2; i++)
    native.gBrowser.addTrustedTab("about:newtab", { inBackground: true });
  const pair = createController(native);
  try {
    const tabs = pair.controller.tabs;
    const ids = () => tabs.snapshot().map((tab) => tab.id);
    const [a, b, x, y] = ids();
    tabs.select(b);
    tabs.toggleMultiSelect(x);
    tabs.move(b, 1);
    assert.deepEqual(ids(), [y, a, b, x]);
    tabs.beginDrag(x);
    tabs.dropDrag(0);
    assert.deepEqual(ids(), [a, b, x, y]);
    const moves = native.gBrowser.actionCalls.filter(
      ([action, tab]) => action === "moveTabTo" && tab.splitview === split,
    );
    assert.equal(moves.length, 2);
  } finally {
    disposePair(pair);
  }
});

test("cross-window drops adopt the live pair once and resolve the dragged side outside another split", () => {
  const source = createNativeWindow();
  const target = createNativeWindow();
  organizeTabs(target);
  const drag = { dragCoordinator: createTestDragCoordinator() };
  const sender = createController(source, [], undefined, {}, drag);
  const receiver = createController(target, [], undefined, {}, drag);
  try {
    const sourceTabs = sender.controller.tabs;
    const targetTabs = receiver.controller.tabs;
    const id = sourceTabs.beginDrag(sourceTabs.snapshot()[1].id);
    const preview = targetTabs.inspectDrag();
    const { split } = organizeTabs(source);
    source.gBrowser.addTrustedTab("about:newtab", { inBackground: true });
    assert.deepEqual(targetTabs.inspectDrag(), preview);
    assert.equal(preview.count, 1);
    const result = targetTabs.dropDrag(1);
    assert.equal(result.index, 3);
    assert.equal(source.tabs.length, 1);
    assert.equal(target.tabs.length, 4);
    const [first, second, left, right] = targetTabs.snapshot();
    assert.equal(first.split.id, second.split.id);
    assert.notEqual(left.split.id, first.split.id);
    assert.equal(left.split.id, right.split.id);
    assert.equal(left.split.active, true);
    assert.equal(right.split.active, false);
    assert.equal(result.tabId, right.id);
    assert.notEqual(target.tabs[2].splitview, split);
    assert.equal(targetTabs.inspectDrag(), null);
    assert.equal(
      sourceTabs.endDrag(id, { cancelled: false, screenX: 0, screenY: 0 }),
      "consumed",
    );
  } finally {
    disposePair(receiver);
    disposePair(sender);
  }
});

test("private-to-private adoption preserves selected split order and counts both panes only once", () => {
  const source = createNativeWindow({ privateWindow: true });
  const target = createNativeWindow({ privateWindow: true });
  const { split } = organizeTabs(source);
  const initial = source.gBrowser.addTrustedTab("about:newtab", {
    inBackground: true,
  });
  source.gBrowser.moveNativeTab(initial, 0);
  source.gBrowser.addTrustedTab("about:newtab", { inBackground: true });
  source.gBrowser.addTrustedTab("about:newtab", { inBackground: true });
  const drag = { dragCoordinator: createTestDragCoordinator() };
  const sender = createController(source, [], undefined, {}, drag);
  const receiver = createController(target, [], undefined, {}, drag);
  try {
    const tabs = sender.controller.tabs;
    const [first, left, right, last] = tabs.snapshot();
    tabs.select(right.id);
    tabs.toggleMultiSelect(first.id);
    tabs.toggleMultiSelect(left.id);
    tabs.toggleMultiSelect(last.id);
    const original = source.tabs.slice(0, 4);
    tabs.beginDrag(right.id);
    const result = receiver.controller.tabs.dropDrag(1);
    assert.equal(result.index, 3);
    assert.deepEqual(target.tabs.slice(1, 5), original);
    assert.equal(source.tabs.length, 1);
    assert.equal(target.gBrowser.selectedTab, original[2]);
    const splitCalls = target.gBrowser.actionCalls.filter(
      ([name]) => name === "adoptSplitView",
    );
    assert.deepEqual(splitCalls, [
      ["adoptSplitView", split, { tabIndex: 2, selectTab: true }],
    ]);
  } finally {
    disposePair(receiver);
    disposePair(sender);
  }
});

test("unavailable, stale or rejected split adoption never falls back to moving one side or detaching", () => {
  const source = createNativeWindow();
  const target = createNativeWindow();
  const { split } = organizeTabs(source);
  const before = source.gBrowser.addTrustedTab("about:newtab", {
    inBackground: true,
  });
  source.gBrowser.moveNativeTab(before, 0);
  const drag = { dragCoordinator: createTestDragCoordinator() };
  const sender = createController(source, [], undefined, {}, drag);
  const receiver = createController(target, [], undefined, {}, drag);
  try {
    const tabs = sender.controller.tabs;
    const [first, left, right] = tabs.snapshot();
    tabs.toggleMultiSelect(first.id);
    delete target.gBrowser.adoptSplitView;
    const id = tabs.beginDrag(left.id);
    assert.throws(
      () => receiver.controller.tabs.dropDrag(0),
      (error) =>
        isFirefoxBridgeError(error) &&
        error.fenneviaCode === "FENNEVIA_FIREFOX_TABS_CAPABILITY_MISSING" &&
        error.fenneviaSymbol === "window.gBrowser.adoptSplitView",
    );
    assert.equal(
      tabs.endDrag(id, { cancelled: false, screenX: 10, screenY: 20 }),
      "consumed",
    );
    tabs.clearMultiSelect();
    target.gBrowser.adoptSplitView = () => null;
    tabs.beginDrag(right.id);
    assert.throws(
      () => receiver.controller.tabs.dropDrag(0),
      /FENNEVIA_FIREFOX_TAB_ADOPT_REJECTED/u,
    );
    target.gBrowser.adoptSplitView = () => {
      throw new Error("refused");
    };
    tabs.beginDrag(right.id);
    assert.throws(
      () => receiver.controller.tabs.dropDrag(0),
      (error) =>
        isFirefoxBridgeError(error) &&
        error.fenneviaCode === "FENNEVIA_FIREFOX_TAB_ADOPT_REJECTED" &&
        error.fenneviaSymbol === "window.gBrowser.adoptSplitView",
    );
    tabs.beginDrag(right.id);
    split.ownerDocument = target.window.document;
    assert.throws(
      () => receiver.controller.tabs.dropDrag(0),
      /FENNEVIA_FIREFOX_TAB_STALE/u,
    );
    assert.equal(drag.dragCoordinator.snapshot().active, false);
    assert.equal(source.tabs.length, 3);
    assert.equal(target.tabs.length, 2);
    assert.equal(
      target.gBrowser.actionCalls.some(([name]) => name === "adoptTab"),
      false,
    );
  } finally {
    disposePair(receiver);
    disposePair(sender);
  }
});

test("same-window tab drag reorders once and records the transfer as consumed", () => {
  const native = createNativeWindow();
  const pair = createController(native);
  try {
    const secondId = pair.controller.tabs.snapshot()[1].id;
    const dragId = pair.controller.tabs.beginDrag(secondId);
    assert.deepEqual(pair.controller.tabs.inspectDrag(), {
      count: 1,
      id: dragId,
      pinned: false,
      source: "same-window",
    });
    assert.deepEqual(pair.controller.tabs.dropDrag(0), {
      index: 0,
      kind: "moved",
      tabId: secondId,
    });
    assert.equal(
      pair.controller.tabs.endDrag(dragId, {
        cancelled: false,
        screenX: 20,
        screenY: 30,
      }),
      "consumed",
    );
    assert.deepEqual(
      pair.controller.tabs.snapshot().map((tab) => tab.title),
      ["Second", "First"],
    );
  } finally {
    disposePair(pair);
  }
});

test("a new same-window drag recovers a transfer left active by a missed no-op drop", () => {
  const native = createNativeWindow();
  const pair = createController(native);
  try {
    const [firstId, secondId] = pair.controller.tabs
      .snapshot()
      .map((tab) => tab.id);
    const staleDragId = pair.controller.tabs.beginDrag(firstId);
    const staleCoordinatorState = pair.dragCoordinator.snapshot();
    assert.equal(staleCoordinatorState.activeId, staleDragId);
    const ended = [];
    pair.dragCoordinator.inspect(
      { contextId: "other-window", windowKind: "normal" },
      (id) => ended.push(id),
    );

    const nextDragId = pair.controller.tabs.beginDrag(secondId);
    assert.deepEqual(ended, [staleDragId]);
    assert.notEqual(nextDragId, staleDragId);
    assert.deepEqual(pair.dragCoordinator.snapshot(), {
      active: true,
      activeId: nextDragId,
      completedId: null,
      completedOutcome: null,
      sourceContextId: staleCoordinatorState.sourceContextId,
    });
    assert.deepEqual(pair.controller.tabs.inspectDrag(), {
      count: 1,
      id: nextDragId,
      pinned: false,
      source: "same-window",
    });
    assert.equal(
      pair.controller.tabs.endDrag(nextDragId, {
        cancelled: true,
        screenX: 0,
        screenY: 0,
      }),
      "cancelled",
    );
    assert.equal(
      native.gBrowser.actionCalls.some(
        ([action]) => action === "replaceTabWithWindow",
      ),
      false,
    );
  } finally {
    disposePair(pair);
  }
});

test("same-context drag recovery does not cancel another window's active transfer", () => {
  const coordinator = createTestDragCoordinator();
  const sourcePair = createController(
    createNativeWindow(),
    [],
    undefined,
    {},
    {
      dragCoordinator: coordinator,
    },
  );
  const targetPair = createController(
    createNativeWindow(),
    [],
    undefined,
    {},
    {
      dragCoordinator: coordinator,
    },
  );
  try {
    const sourceId = sourcePair.controller.tabs.snapshot()[0].id;
    const targetId = targetPair.controller.tabs.snapshot()[1].id;
    const sourceDragId = sourcePair.controller.tabs.beginDrag(sourceId);

    assert.throws(
      () => targetPair.controller.tabs.beginDrag(targetId),
      /FENNEVIA_FIREFOX_TAB_DRAG_BEGIN_REJECTED/u,
    );
    assert.equal(coordinator.snapshot().activeId, sourceDragId);
    assert.equal(
      sourcePair.controller.tabs.endDrag(sourceDragId, {
        cancelled: true,
        screenX: 0,
        screenY: 0,
      }),
      "cancelled",
    );
  } finally {
    disposePair(targetPair);
    disposePair(sourcePair);
  }
});

test("same-window single-tab drag preserves a downward final index", () => {
  const native = createNativeWindow();
  const pair = createController(native);
  try {
    const firstId = pair.controller.tabs.snapshot()[0].id;
    pair.controller.tabs.beginDrag(firstId);

    assert.deepEqual(pair.controller.tabs.dropDrag(1), {
      index: 1,
      kind: "moved",
      tabId: firstId,
    });
    assert.deepEqual(
      pair.controller.tabs.snapshot().map((tab) => tab.title),
      ["Second", "First"],
    );
  } finally {
    disposePair(pair);
  }
});

test("same-window drag rejects a native move that leaves the order unchanged", () => {
  const native = createNativeWindow();
  const pair = createController(native);
  try {
    native.gBrowser.moveTabTo = (tab, options) => {
      native.gBrowser.actionCalls.push(["moveTabTo", tab, options]);
    };
    const firstId = pair.controller.tabs.snapshot()[0].id;
    const dragId = pair.controller.tabs.beginDrag(firstId);

    assert.throws(
      () => pair.controller.tabs.dropDrag(1),
      /FENNEVIA_FIREFOX_TAB_MOVE_REJECTED/u,
    );
    assert.equal(
      pair.controller.tabs.endDrag(dragId, {
        cancelled: true,
        screenX: 0,
        screenY: 0,
      }),
      "cancelled",
    );
  } finally {
    disposePair(pair);
  }
});

test("a window passed over during a drag is released without a local drop or dragend", () => {
  const dragCoordinator = createTestDragCoordinator();
  const createPair = () =>
    createController(
      createNativeWindow(),
      [],
      undefined,
      {},
      { dragCoordinator },
    );
  const source = createPair();
  const target = createPair();
  const third = createPair();
  try {
    const events = [];
    const sourceTabs = source.controller.tabs;
    const targetTabs = target.controller.tabs;
    targetTabs.subscribe((event) => events.push(event));
    const original = targetTabs.snapshot();
    const tab = sourceTabs.snapshot()[1];
    const first = sourceTabs.beginDrag(tab.id);
    // A dragenter and repeated dragovers can be the last events in this window.
    assert.equal(targetTabs.inspectDrag().id, first);
    assert.equal(targetTabs.inspectDrag().id, first);
    assert.deepEqual(events, []);
    const cancel = { cancelled: true, screenX: 0, screenY: 0 };
    sourceTabs.endDrag(first, cancel);
    assert.deepEqual(events, [{ type: "drag-ended", id: first }]);
    assert.strictEqual(targetTabs.snapshot(), original);

    const second = sourceTabs.beginDrag(tab.id);
    assert.equal(targetTabs.inspectDrag().id, second);
    third.controller.tabs.dropDrag(0);
    sourceTabs.endDrag(second, cancel);
    assert.deepEqual(events, [
      { type: "drag-ended", id: first },
      { type: "drag-ended", id: second },
    ]);
    const next = targetTabs.beginDrag(original[0].id);
    assert.equal(targetTabs.endDrag(next, cancel), "cancelled");
    assert.equal(events.length, 2);
  } finally {
    disposePair(third);
    disposePair(target);
    disposePair(source);
  }
});

function createDragPair(sourceNative, targetNative) {
  const drag = { dragCoordinator: createTestDragCoordinator() };
  const sourcePair = createController(sourceNative, [], undefined, {}, drag);
  const targetPair = createController(targetNative, [], undefined, {}, drag);
  return { sourcePair, targetPair, coordinator: drag.dragCoordinator };
}

function previewHost(native, activated) {
  const ownerDocument = native.window.document;
  const node = (localName) => ({ localName, isConnected: true, ownerDocument });
  Object.assign(native.tabs[0], node("tab"), createEventTarget(), {
    isOpen: true,
    visible: true,
  });
  const panel = {
    ...node("panel"),
    ...createEventTarget(),
    state: "closed",
    moveToAnchor() {},
  };
  Object.assign(native.tabContainer, node("tabs"), {
    previewPanel: {
      shouldActivate: () => true,
      activate: (tab) => activated.push(tab),
      tabPanel: { panelElement: panel, deactivate() {} },
    },
  });
  native.window.Services = {
    prefs: {
      getBoolPref: (name) => name.startsWith("browser.tabs.hoverPreview."),
    },
  };
  const host = {
    ...node("button"),
    namespaceURI: "http://www.w3.org/1999/xhtml",
    matches: () => true,
    getBoundingClientRect: () => ({ width: 100, height: 20 }),
    closest: () => ({ getAttribute: () => "left" }),
  };
  const get = ownerDocument.getElementById;
  ownerDocument.getElementById = (id) => {
    if (id === "tab-preview-panel") return panel;
    if (id === "fennevia-shell-frame-host")
      return {
        namespaceURI: host.namespaceURI,
        contains: (node) => node === host,
      };
    return get(id);
  };
  return host;
}

test("closing the dragged tab without dragend releases other windows and restores native previews", () => {
  const sourceNative = createNativeWindow();
  const targetNative = createNativeWindow();
  const activated = [];
  const host = previewHost(targetNative, activated);
  const { sourcePair, targetPair, coordinator } = createDragPair(
    sourceNative,
    targetNative,
  );
  try {
    const source = sourcePair.controller.tabs;
    const target = targetPair.controller.tabs;
    const events = [];
    target.subscribe((event) => events.push(event));
    const targetId = target.snapshot()[0].id;
    const id = source.beginDrag(source.snapshot()[1].id);
    assert.equal(target.inspectDrag().id, id);
    assert.equal(target.previewTab(targetId, host), false);
    const sibling = sourceNative.gBrowser.addTrustedTab("about:blank", {
      inBackground: true,
    });
    sourceNative.gBrowser.removeTab(sibling, {});
    assert.equal(coordinator.snapshot().activeId, id);
    assert.deepEqual(events, []);
    sourceNative.gBrowser.removeTab(sourceNative.tabs[1], {});
    assert.equal(coordinator.snapshot().active, false);
    assert.deepEqual(events, [{ type: "drag-ended", id }]);
    assert.equal(target.previewTab(targetId, host), true);
    assert.deepEqual(activated, [targetNative.tabs[0]]);
    assert.equal(
      source.endDrag(id, { cancelled: false, screenX: 40, screenY: 50 }),
      "cancelled",
    );
    assert.equal(events.length, 1);
  } finally {
    disposePair(targetPair);
    disposePair(sourcePair);
  }
});

test("close cleanup respects replacement drags, restore batching and disposal", async () => {
  const native = createNativeWindow();
  Object.assign(native.window, createEventTarget(), { queueMicrotask });
  const { sourcePair, targetPair, coordinator } = createDragPair(
    native,
    createNativeWindow(),
  );
  try {
    const source = sourcePair.controller.tabs;
    const target = targetPair.controller.tabs;
    const ended = [];
    target.subscribe((event) => ended.push(event.id));
    const [first, second] = source.snapshot();
    const old = source.beginDrag(second.id);
    assert.equal(target.inspectDrag().id, old);
    native.gBrowser.removeTab(native.tabs[1], {});
    assert.deepEqual(ended, [old]);
    const next = source.beginDrag(first.id);
    assert.equal(target.inspectDrag().id, next);
    assert.equal(coordinator.snapshot().activeId, next);

    native.window.dispatch("SSWindowStateBusy", native.window);
    native.gBrowser.removeTab(native.tabs[0], {});
    assert.deepEqual(ended, [old, next]);
    await Promise.resolve();
    const last = source.beginDrag(source.snapshot()[0].id);
    assert.equal(target.inspectDrag().id, last);
    disposePair(sourcePair);
    assert.equal(coordinator.snapshot().active, false);
    assert.deepEqual(ended, [old, next, last]);
  } finally {
    disposePair(targetPair);
    disposePair(sourcePair);
  }
});

test("dragover checks membership without revalidating every row, but drop rejects duplicate native tabs", () => {
  const native = createNativeWindow();
  const target = createNativeWindow();
  const { sourcePair, targetPair, coordinator } = createDragPair(
    native,
    target,
  );
  try {
    const source = sourcePair.controller.tabs;
    const receiver = targetPair.controller.tabs;
    const id = source.beginDrag(source.snapshot()[1].id);
    const sibling = native.tabs[0];
    const getAttribute = sibling.getAttribute;
    let shapeChecks = 0;
    Object.defineProperty(sibling, "getAttribute", {
      get() {
        shapeChecks++;
        return getAttribute;
      },
    });
    for (let i = 0; i < 20; i++) {
      assert.equal(source.inspectDrag().id, id);
      assert.equal(receiver.inspectDrag().id, id);
    }
    assert.equal(shapeChecks, 0);
    native.tabs.push(sibling);
    assert.throws(
      () => receiver.dropDrag(0),
      /FENNEVIA_FIREFOX_TAB_DRAG_UNAVAILABLE/u,
    );
    assert.ok(shapeChecks > 0);
    assert.equal(target.gBrowser.actionCalls.length, 0);
    assert.equal(coordinator.snapshot().completedOutcome, "cancelled");
    native.tabs.pop();
    source.beginDrag(source.snapshot()[1].id);
    native.tabs[1].closing = true;
    assert.equal(receiver.inspectDrag(), null);
    assert.equal(coordinator.snapshot().active, false);
    native.tabs[1].closing = false;
    source.beginDrag(source.snapshot()[1].id);
    native.tabs[1].getAttribute = null;
    assert.equal(receiver.inspectDrag(), null);
  } finally {
    disposePair(targetPair);
    disposePair(sourcePair);
  }
});

test("a shared drag coordinator adopts a tab into another same-kind window", () => {
  const sourceNative = createNativeWindow();
  const targetNative = createNativeWindow();
  const { sourcePair, targetPair, coordinator } = createDragPair(
    sourceNative,
    targetNative,
  );
  try {
    const ended = [];
    targetPair.controller.tabs.subscribe((event) => {
      if (event.type === "drag-ended") ended.push(event.id);
    });
    const sourceId = sourcePair.controller.tabs.snapshot()[1].id;
    const dragId = sourcePair.controller.tabs.beginDrag(sourceId);
    assert.deepEqual(targetPair.controller.tabs.inspectDrag(), {
      count: 1,
      id: dragId,
      pinned: false,
      source: "other-window",
    });
    const result = targetPair.controller.tabs.dropDrag(2);
    assert.deepEqual(ended, []);
    assert.equal(coordinator.snapshot().completedOutcome, "consumed");
    assert.equal(result.kind, "adopted");
    assert.equal(result.index, 2);
    assert.notEqual(result.tabId, sourceId);
    assert.deepEqual(
      targetPair.controller.tabs.snapshot().map((tab) => tab.title),
      ["First", "Second", "Second"],
    );
    assert.equal(sourcePair.controller.tabs.snapshot().length, 1);
    assert.equal(
      sourcePair.controller.tabs.endDrag(dragId, {
        cancelled: false,
        screenX: 40,
        screenY: 50,
      }),
      "consumed",
    );
    assert.equal(
      sourceNative.gBrowser.actionCalls.some(
        ([action]) => action === "replaceTabWithWindow",
      ),
      false,
    );
  } finally {
    disposePair(targetPair);
    disposePair(sourcePair);
  }
});

test("synchronous inspection of a shrinking group cannot cancel an accepted cross-window drop", () => {
  const source = createNativeWindow();
  const target = createNativeWindow();
  const { group } = organizeTabs(source);
  group.tabs = group.tabsAndSplitViews = source.tabs.slice();
  for (const tab of group.tabs)
    Object.assign(tab, { isConnected: true, isOpen: true, splitview: null });
  source.gBrowser.addTrustedTab("about:blank", {});
  Object.assign(source.gBrowser, {
    moveTabsBefore() {},
    moveTabsAfter() {},
    adoptTabGroup() {},
  });
  target.gBrowser.adoptTabGroup = (original, { tabIndex }) => {
    const adopted = { ...original, ownerDocument: target.window.document };
    for (const tab of original.tabs) {
      target.gBrowser.adoptTab(tab, { tabIndex: tabIndex++ });
      tab.group = adopted;
    }
    return adopted;
  };
  const { sourcePair, targetPair, coordinator } = createDragPair(
    source,
    target,
  );
  const sender = createBrowserTabsStateAdapter(sourcePair.controller.tabs);
  const receiver = createBrowserTabsStateAdapter(targetPair.controller.tabs);
  try {
    const ended = [];
    receiver.subscribeDragEnd((id) => ended.push(id));
    const id = sender.beginDrag(sender.snapshot().tabs[1].id, true);
    assert.equal(receiver.inspectDrag().id, id);
    // The group heading inspects the drag from its snapshot subscriber.
    // The first TabClose removes a member before the representative tab.
    const inspections = [];
    sender.subscribe(() => {
      inspections.push([
        sender.inspectDrag(),
        coordinator.snapshot().completedOutcome,
      ]);
    });
    assert.equal(receiver.dropDrag(2).kind, "adopted");
    assert.deepEqual(inspections, [
      [null, "consumed"],
      [null, "consumed"],
    ]);
    assert.deepEqual(ended, []);
    assert.equal(
      sender.endDrag(id, { cancelled: false, screenX: 10, screenY: 10 }),
      "consumed",
    );
  } finally {
    receiver.dispose();
    sender.dispose();
    disposePair(targetPair);
    disposePair(sourcePair);
  }
});

test("normal and private windows cannot inspect or adopt each other's drag", () => {
  const coordinator = createTestDragCoordinator();
  const source = createNativeWindow();
  const target = createNativeWindow({ privateWindow: true });
  organizeTabs(source);
  const sourcePair = createController(
    source,
    [],
    undefined,
    {},
    {
      dragCoordinator: coordinator,
    },
  );
  const privatePair = createController(
    target,
    [],
    undefined,
    {},
    { dragCoordinator: coordinator },
  );
  try {
    for (const [sender, receiver] of [
      [sourcePair.controller.tabs, privatePair.controller.tabs],
      [privatePair.controller.tabs, sourcePair.controller.tabs],
    ]) {
      const dragId = sender.beginDrag(sender.snapshot()[0].id);
      assert.equal(receiver.inspectDrag(), null);
      assert.throws(
        () => receiver.dropDrag(0),
        /FENNEVIA_FIREFOX_TAB_DRAG_UNAVAILABLE/u,
      );
      assert.equal(
        sender.endDrag(dragId, { cancelled: true, screenX: 0, screenY: 0 }),
        "cancelled",
      );
    }
    assert.equal(source.gBrowser.actionCalls.length, 0);
    assert.equal(target.gBrowser.actionCalls.length, 0);
  } finally {
    disposePair(privatePair);
    disposePair(sourcePair);
  }
});

test("unhandled drag end detaches a tab while cancellation and policy keep it", () => {
  const native = createNativeWindow();
  const pair = createController(native);
  try {
    const firstId = pair.controller.tabs.snapshot()[0].id;
    const firstNativeTab = native.tabs[0];
    const cancelledId = pair.controller.tabs.beginDrag(firstId);
    assert.equal(
      pair.controller.tabs.endDrag(cancelledId, {
        cancelled: true,
        screenX: 200,
        screenY: 300,
      }),
      "cancelled",
    );
    assert.equal(
      native.gBrowser.actionCalls.some(
        ([action]) => action === "replaceTabWithWindow",
      ),
      false,
    );

    const detachedId = pair.controller.tabs.beginDrag(firstId);
    assert.equal(
      pair.controller.tabs.endDrag(detachedId, {
        cancelled: false,
        screenX: 200,
        screenY: 300,
      }),
      "detached",
    );
    assert.deepEqual(native.gBrowser.actionCalls.at(-1), [
      "replaceTabWithWindow",
      firstNativeTab,
      { screenX: 200, screenY: 300, suppressanimation: 1 },
    ]);
    assert.equal(pair.dragCoordinator.snapshot().completedOutcome, "consumed");
  } finally {
    disposePair(pair);
  }

  const blockedNative = createNativeWindow();
  const blockedPair = createController(
    blockedNative,
    [],
    undefined,
    {},
    { detachAllowed: false },
  );
  try {
    const tabId = blockedPair.controller.tabs.snapshot()[0].id;
    const dragId = blockedPair.controller.tabs.beginDrag(tabId);
    assert.equal(
      blockedPair.controller.tabs.endDrag(dragId, {
        cancelled: false,
        screenX: 20,
        screenY: 30,
      }),
      "blocked",
    );
    assert.equal(blockedNative.tabs.length, 2);
  } finally {
    disposePair(blockedPair);
  }
});

test("context-menu open failures and disposal release native UI handoffs", () => {
  const failedNative = createNativeWindow();
  failedNative.tabContextMenu.openPopup = () => {
    throw new Error("popup unavailable");
  };
  const failedPair = createController(failedNative);
  try {
    const tabId = failedPair.controller.tabs.snapshot()[0].id;
    assert.throws(
      () =>
        failedPair.controller.tabs.openContextMenu(tabId, {
          screenX: 10,
          screenY: 20,
        }),
      /FENNEVIA_FIREFOX_TAB_CONTEXT_MENU_REJECTED/u,
    );
    assert.deepEqual(failedPair.handoffCalls, [
      ["begin", "tabContextMenu"],
      ["end", "tabContextMenu"],
    ]);
  } finally {
    disposePair(failedPair);
  }

  const openNative = createNativeWindow();
  const openPair = createController(openNative);
  const tabId = openPair.controller.tabs.snapshot()[0].id;
  openPair.controller.tabs.openContextMenu(tabId, {
    screenX: 10,
    screenY: 20,
  });
  assert.equal(openPair.controller.dispose(), true);
  assert.deepEqual(openPair.handoffCalls, [
    ["begin", "tabContextMenu"],
    ["end", "tabContextMenu"],
  ]);
  openPair.boundary.dispose();
});

test("a rejected native UI handoff prevents the tab context menu from opening", () => {
  const native = createNativeWindow();
  const pair = createController(native, [], undefined, {
    begin() {
      return false;
    },
  });
  try {
    const tabId = pair.controller.tabs.snapshot()[0].id;
    assert.throws(
      () =>
        pair.controller.tabs.openContextMenu(tabId, {
          screenX: 10,
          screenY: 20,
        }),
      /FENNEVIA_FIREFOX_TAB_CONTEXT_MENU_HANDOFF_REJECTED/u,
    );
    assert.equal(native.tabContextMenu.triggerNode, undefined);
    assert.deepEqual(pair.handoffCalls, [["begin", "tabContextMenu"]]);
  } finally {
    disposePair(pair);
  }
});

test("missing moveTabTo fails health with a typed current-build diagnostic", () => {
  const native = createNativeWindow();
  native.gBrowser.moveTabTo = undefined;
  const boundary = createFirefoxBridgeBoundary({
    buildId: "20260810162159",
    contextId: "window-00000000-0000-4000-8000-888888888888",
    firefoxVersion: "153.0.4",
    window: native.window,
    windowKind: "normal",
  });
  try {
    assert.throws(
      () =>
        createFirefoxTabsBridge({
          beginNativePopupHandoff() {
            return true;
          },
          boundary,
          dragCoordinator: createTestDragCoordinator(),
          endNativePopupHandoff() {},
          isTabDetachAllowed() {
            return true;
          },
          onError() {},
          window: native.window,
        }),
      (error) =>
        isFirefoxBridgeError(error) &&
        error.fenneviaCode === "FENNEVIA_FIREFOX_TABS_CAPABILITY_MISSING" &&
        error.fenneviaSymbol === "window.gBrowser.moveTabTo" &&
        error.fenneviaBuildId === "20260810162159",
    );
  } finally {
    boundary.dispose();
  }
});

test("missing cross-window tab APIs fail health at their exact symbols", () => {
  for (const methodName of ["adoptTab", "replaceTabWithWindow"]) {
    const native = createNativeWindow();
    native.gBrowser[methodName] = undefined;
    const boundary = createFirefoxBridgeBoundary({
      buildId: "20260812182057",
      contextId: `window-00000000-0000-4000-8000-${String(
        ++nextContextSequence,
      ).padStart(12, "0")}`,
      firefoxVersion: "154.0",
      window: native.window,
      windowKind: "normal",
    });
    try {
      assert.throws(
        () =>
          createFirefoxTabsBridge({
            beginNativePopupHandoff() {
              return true;
            },
            boundary,
            dragCoordinator: createTestDragCoordinator(),
            endNativePopupHandoff() {},
            isTabDetachAllowed() {
              return true;
            },
            onError() {},
            window: native.window,
          }),
        (error) =>
          isFirefoxBridgeError(error) &&
          error.fenneviaCode === "FENNEVIA_FIREFOX_TABS_CAPABILITY_MISSING" &&
          error.fenneviaSymbol === `window.gBrowser.${methodName}` &&
          error.fenneviaBuildId === "20260812182057",
      );
    } finally {
      boundary.dispose();
    }
  }
});

test("missing gBrowser event-target capability fails before crash listeners attach", () => {
  const native = createNativeWindow();
  native.gBrowser.removeEventListener = undefined;
  const boundary = createFirefoxBridgeBoundary({
    buildId: "20260812182057",
    contextId: "window-00000000-0000-4000-8000-999999999999",
    firefoxVersion: "154.0",
    window: native.window,
    windowKind: "normal",
  });
  try {
    assert.throws(
      () =>
        createFirefoxTabsBridge({
          beginNativePopupHandoff() {
            return true;
          },
          boundary,
          dragCoordinator: createTestDragCoordinator(),
          endNativePopupHandoff() {},
          isTabDetachAllowed() {
            return true;
          },
          onError() {},
          window: native.window,
        }),
      (error) =>
        isFirefoxBridgeError(error) &&
        error.fenneviaCode === "FENNEVIA_FIREFOX_TABS_CAPABILITY_MISSING" &&
        error.fenneviaSymbol ===
          "window.gBrowser.addEventListener.removeEventListener" &&
        error.fenneviaBuildId === "20260812182057",
    );
    assert.equal(native.tabContainer.listenerCount(), 0);
    assert.equal(native.gBrowser.listenerCount(), 0);
  } finally {
    boundary.dispose();
  }
});

test("Accel toggle and Shift range keep the active tab and snapshot multiselected", () => {
  const native = createNativeWindow();
  native.gBrowser.addTrustedTab("about:newtab", { inBackground: true });
  const pair = createController(native);
  try {
    const [, secondId, thirdId] = pair.controller.tabs
      .snapshot()
      .map((tab) => tab.id);
    const activeTab = native.gBrowser.selectedTab;

    pair.controller.tabs.toggleMultiSelect(secondId);
    assert.equal(native.gBrowser.selectedTab, activeTab);
    assert.equal(pair.controller.tabs.snapshot()[0].multiselected, true);
    assert.equal(pair.controller.tabs.snapshot()[1].multiselected, true);
    assert.equal(pair.controller.tabs.snapshot()[1].selected, false);
    assert.ok(
      native.gBrowser.actionCalls.some(
        ([action]) => action === "addToMultiSelectedTabs",
      ),
    );

    pair.controller.tabs.selectRange(thirdId);
    assert.equal(native.gBrowser.selectedTab, native.tabs[1]);
    assert.equal(pair.controller.tabs.snapshot()[2].selected, false);
    assert.deepEqual(
      pair.controller.tabs.snapshot().map((tab) => tab.multiselected === true),
      [false, true, true],
    );
    assert.ok(
      native.gBrowser.actionCalls.some(
        ([action]) => action === "addRangeToMultiSelectedTabs",
      ),
    );

    pair.controller.tabs.activateKeepingMultiSelect(thirdId);
    const afterKeep = pair.controller.tabs.snapshot();
    assert.equal(afterKeep[2].selected, true);
    assert.equal(afterKeep.filter((tab) => tab.multiselected).length, 2);
  } finally {
    disposePair(pair);
  }
});

test("row close, pin, and mute on a multiselected tab use native multi-select APIs", () => {
  const native = createNativeWindow();
  native.gBrowser.addTrustedTab("about:newtab", { inBackground: true });
  const pair = createController(native);
  try {
    const [, secondId] = pair.controller.tabs.snapshot().map((tab) => tab.id);
    pair.controller.tabs.toggleMultiSelect(secondId);
    native.gBrowser.actionCalls.length = 0;

    pair.controller.tabs.toggleMute(secondId);
    assert.ok(
      native.gBrowser.actionCalls.some(
        ([action]) => action === "toggleMuteAudioOnMultiSelectedTabs",
      ),
    );

    pair.controller.tabs.pin(secondId);
    assert.ok(
      native.gBrowser.actionCalls.some(
        ([action]) => action === "pinMultiSelectedTabs",
      ),
    );

    native.gBrowser.actionCalls.length = 0;
    pair.controller.tabs.close(secondId);
    assert.ok(
      native.gBrowser.actionCalls.some(
        ([action]) => action === "removeMultiSelectedTabs",
      ),
    );
  } finally {
    disposePair(pair);
  }
});

test("clearing multi-select calls the native clear API", () => {
  const native = createNativeWindow();
  native.gBrowser.addTrustedTab("about:newtab", { inBackground: true });
  const pair = createController(native);
  try {
    const [, secondId] = pair.controller.tabs.snapshot().map((tab) => tab.id);
    pair.controller.tabs.toggleMultiSelect(secondId);
    native.gBrowser.actionCalls.length = 0;
    pair.controller.tabs.clearMultiSelect();
    assert.ok(
      native.gBrowser.actionCalls.some(
        ([action]) => action === "clearMultiSelectedTabs",
      ),
    );
  } finally {
    disposePair(pair);
  }
});

test("keyboard moves target the final start of a multi-selected block in both directions", () => {
  const native = createNativeWindow();
  const moving = native.tabs.slice();
  native.gBrowser.addTrustedTab("about:newtab", { inBackground: true });
  native.gBrowser.addTrustedTab("about:newtab", { inBackground: true });
  const pair = createController(native);
  try {
    const tabs = pair.controller.tabs;
    const ids = () => tabs.snapshot().map((tab) => tab.id);
    const [a, b, c, d] = ids();
    tabs.toggleMultiSelect(b);
    tabs.move(b, 2);
    assert.deepEqual(ids(), [c, d, a, b]);
    tabs.move(b, 0);
    assert.deepEqual(ids(), [a, b, c, d]);
    for (const [action, tab] of native.gBrowser.actionCalls) {
      if (action === "moveTabTo") assert.ok(moving.includes(tab));
    }
  } finally {
    disposePair(pair);
  }
});

test("group drag captures count and moves the block with moveTabTo", () => {
  const native = createNativeWindow();
  native.gBrowser.addTrustedTab("about:newtab", { inBackground: true });
  const pair = createController(native);
  try {
    const [, secondId, thirdId] = pair.controller.tabs
      .snapshot()
      .map((tab) => tab.id);
    pair.controller.tabs.select(secondId);
    pair.controller.tabs.toggleMultiSelect(thirdId);
    const dragId = pair.controller.tabs.beginDrag(thirdId);
    assert.deepEqual(pair.controller.tabs.inspectDrag(), {
      count: 2,
      id: dragId,
      pinned: false,
      source: "same-window",
    });

    const moved = pair.controller.tabs.dropDrag(0);
    assert.equal(moved.kind, "moved");
    const moveCalls = native.gBrowser.actionCalls.filter(
      ([action]) => action === "moveTabTo",
    );
    assert.ok(moveCalls.length >= 1);
  } finally {
    disposePair(pair);
  }
});

test("group drag uses the insertion index not the single-tab destination", () => {
  const native = createNativeWindow();
  for (let index = 0; index < 5; index += 1) {
    native.gBrowser.addTrustedTab("about:newtab", { inBackground: true });
  }
  const pair = createController(native);
  try {
    const ids = pair.controller.tabs.snapshot().map((tab) => tab.id);
    assert.equal(ids.length, 7);
    pair.controller.tabs.select(ids[0]);
    pair.controller.tabs.toggleMultiSelect(ids[1]);
    pair.controller.tabs.toggleMultiSelect(ids[2]);
    pair.controller.tabs.beginDrag(ids[0]);
    pair.controller.tabs.dropDrag(3);
    assert.deepEqual(
      pair.controller.tabs.snapshot().map((tab) => tab.id),
      [ids[3], ids[0], ids[1], ids[2], ids[4], ids[5], ids[6]],
    );
  } finally {
    disposePair(pair);
  }
});

test("adopting a multi-selected set sends the selected tab last", () => {
  const coordinator = createTestDragCoordinator();
  const sourceNative = createNativeWindow();
  sourceNative.gBrowser.addTrustedTab("about:newtab", { inBackground: true });
  const targetNative = createNativeWindow();
  const sourcePair = createController(
    sourceNative,
    [],
    undefined,
    {},
    { dragCoordinator: coordinator },
  );
  const targetPair = createController(
    targetNative,
    [],
    undefined,
    {},
    { dragCoordinator: coordinator },
  );
  try {
    const [, secondId] = sourcePair.controller.tabs
      .snapshot()
      .map((tab) => tab.id);
    sourcePair.controller.tabs.toggleMultiSelect(secondId);
    sourcePair.controller.tabs.beginDrag(secondId);
    assert.equal(targetPair.controller.tabs.inspectDrag().count, 2);
    targetNative.gBrowser.actionCalls.length = 0;
    targetPair.controller.tabs.dropDrag(0);
    const adoptCalls = targetNative.gBrowser.actionCalls.filter(
      ([action]) => action === "adoptTab",
    );
    assert.equal(adoptCalls.length, 2);
    assert.equal(adoptCalls[0][2].selectTab, false);
    assert.equal(adoptCalls[1][2].selectTab, true);
  } finally {
    disposePair(targetPair);
    disposePair(sourcePair);
  }
});

test("detaching a captured multi-select set uses replaceTabsWithWindow", () => {
  const native = createNativeWindow();
  native.gBrowser.addTrustedTab("about:newtab", { inBackground: true });
  const pair = createController(native);
  try {
    const [, secondId] = pair.controller.tabs.snapshot().map((tab) => tab.id);
    pair.controller.tabs.toggleMultiSelect(secondId);
    const dragId = pair.controller.tabs.beginDrag(secondId);
    native.gBrowser.actionCalls.length = 0;
    const result = pair.controller.tabs.endDrag(dragId, {
      cancelled: false,
      screenX: 40,
      screenY: 50,
    });
    assert.equal(result, "detached");
    assert.ok(
      native.gBrowser.actionCalls.some(
        ([action]) => action === "replaceTabsWithWindow",
      ),
    );
    assert.equal(
      native.gBrowser.actionCalls.some(
        ([action]) => action === "replaceTabWithWindow",
      ),
      false,
    );
  } finally {
    disposePair(pair);
  }
});
