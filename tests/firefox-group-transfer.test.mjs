// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";
import { afterEach, test } from "bun:test";
import { createFirefoxBridgeBoundary } from "../src/firefox/bridge-boundary.ts";
import { createFirefoxTabDragCoordinator } from "../src/firefox/tabs/drag-coordinator.ts";
import {
  createGroupDrag,
  moveGroup,
} from "../src/firefox/tabs/group-transfer.ts";
import { adoptDraggedTabs } from "../src/firefox/tabs/split-transfer.ts";

const boundaries = new Set();
let sequence = 0;
afterEach(() => {
  for (const boundary of boundaries) boundary.dispose();
  boundaries.clear();
});

function fixture(windowKind = "normal") {
  const document = { documentURI: "chrome://browser/content/browser.xhtml" };
  const browser = { openTabs: [] };
  const window = { document, gBrowser: browser };
  document.defaultView = window;
  const boundary = createFirefoxBridgeBoundary({
    buildId: "20261218144139",
    contextId: "window-group-" + ++sequence,
    firefoxVersion: "162.0.2",
    window,
    windowKind,
  });
  boundaries.add(boundary);
  const element = (localName) => ({
    ownerDocument: document,
    isConnected: true,
    localName,
  });
  const tab = (pinned = false) => {
    const member = {
      ...element("tab"),
      isOpen: true,
      pinned,
      getAttribute() {
        assert.fail("Group transfers must not read labels or identifiers");
      },
      hasAttribute(name) {
        return name === "pinned" && this.pinned;
      },
    };
    browser.openTabs.push(member);
    return member;
  };
  const group = (withSplit = false) => {
    const tabs = [tab(), tab()];
    let units = tabs;
    if (withSplit) {
      const pair = { ...element("tab-split-view-wrapper"), tabs: tabs.slice() };
      tabs[0].splitview = tabs[1].splitview = pair;
      tabs.push(tab());
      units = [pair, tabs[2]];
    }
    const wrapper = { ...element("tab-group"), tabs, tabsAndSplitViews: units };
    for (const member of tabs) member.group = wrapper;
    return wrapper;
  };
  return { boundary, browser, document, tab, group, window };
}

function begin(source, group, handle = group.tabs[0]) {
  const coordinator = createFirefoxTabDragCoordinator({
    createToken: () => "tab-transfer-12345678",
  });
  const { contextId, windowKind } = source.boundary.snapshot();
  const drag = createGroupDrag(source.boundary, handle, group, source.document);
  coordinator.begin({
    ...drag,
    pinned: false,
    sourceContextId: contextId,
    sourceWindowKind: windowKind,
    tab: handle,
  });
  return {
    coordinator,
    transfer: coordinator.resolve({ contextId, windowKind }),
  };
}

function adopt(target, transfer, slot = 0) {
  return adoptDraggedTabs(
    target.boundary,
    transfer,
    target.browser,
    target.document,
    slot,
  );
}

test("group moves use original slots, skip their own span and never nest or cross pins", () => {
  const source = fixture();
  const { boundary, browser, document } = source;
  const pinned = source.tab(true);
  const moving = source.group(true);
  const neighbor = source.group();
  const last = source.tab();
  const { transfer } = begin(source, moving);
  const move = (slot) => moveGroup(boundary, transfer, browser, document, slot);
  const calls = [];
  const place = ([group], anchor, after) => {
    assert.equal(group, moving);
    calls.push([anchor, after]);
    const remaining = browser.openTabs.filter((tab) => tab.group !== moving);
    const adjacent = anchor.tabs ?? [anchor];
    const start = remaining.indexOf(adjacent[0]);
    remaining.splice(start + (after ? adjacent.length : 0), 0, ...moving.tabs);
    browser.openTabs = remaining;
  };
  browser.moveTabsBefore = (groups, anchor) => place(groups, anchor, false);
  browser.moveTabsAfter = (groups, anchor) => place(groups, anchor, true);
  for (const slot of [0, 1, 2, 3, 4]) assert.equal(move(slot), 1);
  assert.equal(calls.length, 0);
  assert.equal(move(5), 3);
  assert.equal(move(2), 1);
  assert.equal(move(7), 4);
  assert.equal(move(0), 1);
  assert.deepEqual(calls, [
    [neighbor, true],
    [neighbor, false],
    [last, true],
    [neighbor, false],
  ]);
  assert.deepEqual(browser.openTabs, [
    pinned,
    ...moving.tabs,
    ...neighbor.tabs,
    last,
  ]);
  assert.throws(() => move(8), /GROUP_STALE/u);
  browser.moveTabsAfter = () => {};
  assert.throws(() => move(7), /MOVE_REJECTED/u);
});

test("a stale group cancels the transfer and releases its preview before any mutation", () => {
  for (const change of [
    (_source, group) => {
      group.isConnected = false;
    },
    (_source, group) => {
      group.tabs[0].group = { ...group };
    },
    (_source, group) => {
      group.tabs[1].ownerDocument = {};
    },
    (_source, group) => {
      group.tabs[1].isOpen = false;
    },
    (_source, group) => {
      group.tabs[1].pinned = true;
    },
    (_source, group) => {
      group.tabs.pop();
    },
    (source, group) => {
      group.tabs.reverse();
      source.browser.openTabs.reverse();
    },
    (source, group) => {
      const extra = source.tab();
      extra.group = group;
      group.tabs.push(extra);
    },
    (source) => {
      source.window.gBrowser = { ...source.browser };
    },
    (source) => {
      source.document.defaultView = null;
    },
    (source) => {
      source.boundary.dispose();
    },
  ]) {
    const source = fixture();
    const group = source.group();
    const target = fixture();
    const { coordinator, transfer } = begin(source, group);
    assert.ok(Object.isFrozen(transfer.movingTabs));
    const ended = [];
    coordinator.inspect(target.boundary.snapshot(), (id) => ended.push(id));
    change(source, group);
    assert.equal(coordinator.resolve(target.boundary.snapshot()), null);
    assert.deepEqual(ended, [transfer.id]);
    assert.throws(() => adopt(target, transfer), /GROUP_STALE/u);
    assert.equal(target.browser.openTabs.length, 0);
  }
});

test("same-kind group adoption uses the native wrapper and preserves split order", () => {
  const source = fixture("private");
  const group = source.group(true);
  const target = fixture("private");
  const pinned = target.tab(true);
  const neighbor = target.group();
  const { coordinator, transfer } = begin(source, group, group.tabs[1]);
  const normal = fixture();
  assert.equal(coordinator.inspect(normal.boundary.snapshot()), null);
  assert.equal(coordinator.resolve(normal.boundary.snapshot()), null);
  assert.throws(() => adopt(normal, transfer), /GROUP_STALE/u);
  assert.deepEqual(coordinator.inspect(target.boundary.snapshot()), {
    id: transfer.id,
    source: "other-window",
    count: 1,
    pinned: false,
  });
  let result;
  target.browser.adoptTabGroup = function (wrapper, options) {
    assert.equal(this, target.browser);
    assert.equal(wrapper, group);
    assert.deepEqual(options, { tabIndex: 3 });
    source.browser.openTabs = [];
    result = target.group(true);
    return result;
  };
  const moved = adopt(
    target,
    coordinator.resolve(target.boundary.snapshot()),
    2,
  );
  assert.equal(moved, result.tabs[1]);
  assert.deepEqual(target.browser.openTabs, [
    pinned,
    ...neighbor.tabs,
    ...result.tabs,
  ]);
});

test("a multiselection of all members remains an ordinary tab transfer", () => {
  const source = fixture();
  const group = source.group();
  const target = fixture();
  const calls = [];
  target.browser.adoptTab = (tab, { tabIndex }) => {
    calls.push([tab, tabIndex]);
    return target.tab();
  };
  const moved = adopt(target, {
    tab: group.tabs[0],
    movingTabs: group.tabs,
    pinned: false,
  });
  assert.equal(moved, target.browser.openTabs[0]);
  assert.deepEqual(calls, [
    [group.tabs[0], 0],
    [group.tabs[1], 1],
  ]);
});

test("a damaged split, missing owner or rejected adoption never falls back to individual tabs", () => {
  const source = fixture();
  const group = source.group(true);
  const target = fixture();
  const { transfer } = begin(source, group);
  target.browser.adoptTab = () => assert.fail("individual adoption");
  const units = group.tabsAndSplitViews;
  group.tabsAndSplitViews = group.tabs;
  assert.throws(() => adopt(target, transfer), /GROUP_STALE/u);
  group.tabsAndSplitViews = units;
  assert.throws(() => adopt(target, transfer), /CAPABILITY_MISSING/u);
  target.browser.adoptTabGroup = () => {
    throw new Error("native failure");
  };
  assert.throws(
    () => adopt(target, transfer),
    (error) =>
      error.fenneviaSymbol === "window.gBrowser.adoptTabGroup" &&
      !String(error).includes("native failure"),
  );
  target.browser.adoptTabGroup = () => null;
  assert.throws(() => adopt(target, transfer), /ADOPT_REJECTED/u);
  target.browser.adoptTabGroup = () => {
    const result = target.group(true);
    for (const tab of result.tabs) tab.splitview = null;
    result.tabsAndSplitViews = result.tabs;
    return result;
  };
  assert.throws(() => adopt(target, transfer), /ADOPT_REJECTED/u);
});
