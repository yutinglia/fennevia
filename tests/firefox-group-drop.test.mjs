// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";
import { afterEach, test } from "bun:test";
import { createFirefoxBridgeBoundary } from "../src/firefox/bridge-boundary.ts";
import {
  dropTabsOnGroup,
  groupCreationDelay,
} from "../src/firefox/tabs/group-drop.ts";

const boundaries = new Set();
afterEach(() => {
  for (const boundary of boundaries) boundary.dispose();
  boundaries.clear();
});

function fixture() {
  const prefs = new Map([
    ["browser.tabs.groups.enabled", true],
    ["browser.tabs.dragDrop.createGroup.enabled", true],
    ["browser.tabs.dragDrop.createGroup.delayMS", 350],
  ]);
  const read = (name, fallback) => prefs.get(name) ?? fallback;
  const document = {
    documentURI: "chrome://browser/content/browser.xhtml",
    getElementById: (id) => (id === "tab-group-editor" ? menu : null),
  };
  const element = (localName) => ({
    localName,
    ownerDocument: document,
    isConnected: true,
  });
  const menu = {
    ...element("tabgroup-menu"),
    openCreateModal() {
      assert.fail("Only Firefox may open the editor");
    },
    get nextUnusedColor() {
      return assert.fail("Only Firefox may choose the colour");
    },
  };
  const tab = () => ({
    ...element("tab"),
    isOpen: true,
    hasAttribute(name) {
      return this[name] === true;
    },
    getAttribute() {
      assert.fail("Drop validation must not read tab content");
    },
  });
  const handle = tab(),
    other = tab(),
    member = tab();
  const context = { isUserTriggered: true };
  const calls = [];
  const group = {
    ...element("tab-group"),
    collapsed: true,
    addTabs(tabs) {
      calls.push(tabs);
      for (const tab of tabs) tab.group = this;
      browser.openTabs = [member, ...tabs];
    },
  };
  const browser = {
    openTabs: [handle, other, member],
    tabGroupMenu: menu,
    TabMetrics: {
      METRIC_SOURCE: { DRAG_AND_DROP: "drag" },
      userTriggeredContext(source) {
        assert.equal(source, "drag");
        return context;
      },
    },
    addTabGroup(tabs, options) {
      assert.strictEqual(this, browser);
      calls.push({ tabs, options });
      for (const tab of tabs) tab.group = group;
      this.openTabs = [other, ...tabs];
      return group;
    },
  };
  const window = {
    document,
    gBrowser: browser,
    Services: { prefs: { getBoolPref: read, getIntPref: read } },
  };
  document.defaultView = window;
  const contextId = `window-group-drop-${boundaries.size}`;
  const boundary = createFirefoxBridgeBoundary({
    window,
    contextId,
    firefoxVersion: "162.0",
    buildId: "20261202184225",
    windowKind: "normal",
  });
  boundaries.add(boundary);
  const transfer = {
    tab: handle,
    movingTabs: [handle],
    pinned: false,
    sourceContextId: contextId,
    sourceWindowKind: "normal",
  };
  const drop = (target = null) =>
    dropTabsOnGroup(boundary, window, transfer, member, target);
  return {
    prefs,
    window,
    menu,
    browser,
    group,
    member,
    handle,
    other,
    transfer,
    context,
    calls,
    drop,
  };
}

test("creation respects live Firefox preferences and leaves the target first with native user context", () => {
  const { window, prefs, drop, member, handle, calls, context } = fixture();
  assert.equal(groupCreationDelay(window), 350);
  prefs.set("browser.tabs.dragDrop.createGroup.delayMS", 0);
  assert.equal(groupCreationDelay(window), 0);
  prefs.set("browser.tabs.dragDrop.createGroup.enabled", false);
  assert.equal(groupCreationDelay(window), null);
  assert.throws(() => drop(), /GROUP_STALE/u);
  prefs.set("browser.tabs.dragDrop.createGroup.enabled", true);
  assert.equal(drop(), 2);
  assert.deepEqual(calls, [
    {
      tabs: [member, handle],
      options: { insertBefore: member, metricsContext: context },
    },
  ]);
});

test("missing preferences, invalid intervals and missing native capabilities disable creation", () => {
  for (const alter of [
    (f) => f.prefs.delete("browser.tabs.groups.enabled"),
    (f) => f.prefs.delete("browser.tabs.dragDrop.createGroup.delayMS"),
    (f) => f.prefs.set("browser.tabs.dragDrop.createGroup.delayMS", 1.5),
    (f) => f.prefs.set("browser.tabs.dragDrop.createGroup.delayMS", 2 ** 31),
    (f) => delete f.window.Services,
    (f) => delete f.browser.addTabGroup,
    (f) => delete f.menu.openCreateModal,
    (f) => (f.menu.isConnected = false),
    (f) => delete f.browser.TabMetrics.METRIC_SOURCE.DRAG_AND_DROP,
  ]) {
    const f = fixture();
    alter(f);
    assert.equal(groupCreationDelay(f.window), null);
    assert.throws(() => f.drop(), /GROUP_STALE/u);
    assert.equal(f.calls.length, 0);
  }
});

test("joining an existing group uses open order, including explicitly selected members of another group", () => {
  const { drop, group, member, handle, other, transfer, calls, prefs } =
    fixture();
  member.group = group;
  handle.group = other.group = { ...group };
  handle.multiselected = other.multiselected = true;
  transfer.movingTabs = [other, handle];
  prefs.clear();
  assert.equal(drop(group), 1);
  assert.deepEqual(calls, [[handle, other]]);
  assert.equal(group.collapsed, true);
});

test("a group drop validates the whole source before changing membership", () => {
  for (const invalidate of [
    (f) => (f.transfer.operation = "move-group"),
    (f) => (f.transfer.movingTabs = [f.handle, f.handle]),
    (f) => (f.transfer.movingTabs = [f.other]),
    (f) => (f.other.group = f.group),
    (f) => (f.other.pinned = true),
    (f) => (f.other.splitview = {}),
    (f) => (f.other.ownerDocument = {}),
    (f) => (f.other.isOpen = false),
    (f) => (f.other.multiselected = false),
    (f) => f.browser.openTabs.splice(1, 1),
    (f) => (f.member.group = null),
    (f) => delete f.group.addTabs,
  ]) {
    const f = fixture();
    f.member.group = f.group;
    f.handle.multiselected = f.other.multiselected = true;
    f.transfer.movingTabs = [f.handle, f.other];
    invalidate(f);
    assert.throws(() => f.drop(f.group), /GROUP_STALE/u);
    assert.equal(f.calls.length, 0);
  }
});

test("creation requires an ordinary single source and a different ungrouped target", () => {
  for (const invalidate of [
    (f) => (f.handle.multiselected = true),
    (f) => (f.handle.group = f.group),
    (f) => (f.member.group = f.group),
    (f) => (f.member.splitview = {}),
    (f) => (f.member.pinned = true),
    (f) => (f.transfer.pinned = true),
    (f) => {
      f.transfer.tab = f.member;
      f.transfer.movingTabs = [f.member];
    },
    (f) => {
      f.handle.multiselected = f.other.multiselected = true;
      f.transfer.movingTabs.push(f.other);
    },
  ]) {
    const f = fixture();
    invalidate(f);
    assert.throws(() => f.drop(), /GROUP_STALE/u);
    assert.equal(f.calls.length, 0);
  }
});

test("rejected, partial and throwing native actions produce typed failures", () => {
  const f = fixture();
  f.context.isUserTriggered = false;
  assert.throws(() => f.drop(), /GROUP_REJECTED/u);
  assert.equal(f.calls.length, 0);
  f.context.isUserTriggered = true;
  f.browser.addTabGroup = () => {
    throw new Error("native failure");
  };
  assert.throws(
    () => f.drop(),
    (error) =>
      error.fenneviaCode === "FENNEVIA_FIREFOX_TAB_GROUP_REJECTED" &&
      error.fenneviaSymbol === "window.gBrowser.addTabGroup",
  );
  f.member.group = f.group;
  f.group.addTabs = () => {};
  assert.throws(() => f.drop(f.group), /GROUP_REJECTED/u);
});
