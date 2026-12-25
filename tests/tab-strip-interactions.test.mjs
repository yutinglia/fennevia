// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";
import { test } from "bun:test";

import { createTabDragGeometry } from "../src/shell/features/tabs/tab-drag-geometry.ts";
import { createTabFocus } from "../src/shell/features/tabs/tab-focus.ts";

const external = {
  source: "other-window",
  id: "drag",
  pinned: false,
  count: 1,
};
const local = { ...external, source: "same-window" };

function createList(horizontal = false) {
  let origin = 100;
  const rect = (offset, size) =>
    horizontal
      ? { left: origin + offset, right: origin + offset + size, width: size }
      : { top: origin + offset, bottom: origin + offset + size, height: size };
  const viewport = (offset, size) => ({
    scrollTop: 0,
    scrollLeft: 0,
    getBoundingClientRect: () => rect(offset, size),
  });
  const strip = {
    horizontal,
    tabs: ["p", "q", "a", "b", "c", "d"].map((id, i) => ({
      id,
      pinned: i < 2,
    })),
    pinned: viewport(0, 80),
    regular: viewport(80, 160),
  };
  const rows = strip.tabs.map((_, index) => viewport(index * 40, 40));
  const list = { ...viewport(0, 240), querySelectorAll: () => rows };
  const geometry = createTabDragGeometry(() => strip);
  return {
    geometry,
    list,
    strip,
    rows,
    move: () => {
      origin += 20;
    },
  };
}

for (const horizontal of [false, true]) {
  test(`drag hit testing follows list movement and independent ${horizontal ? "horizontal" : "vertical"} scroll`, () => {
    const { geometry, list, strip, move } = createList(horizontal);
    const axis = horizontal ? "scrollLeft" : "scrollTop";
    const target = (pointer) => geometry.resolve(list, external, null, pointer);
    assert.deepEqual(target(225), {
      targetIndex: 3,
      translation: null,
      marker: 120,
      preview: { index: 3, position: "before" },
    });
    assert.equal(geometry.itemSize(strip.regular, false), 40);
    strip.pinned[axis] = 30;
    assert.equal(target(225).targetIndex, 3);
    assert.equal(
      geometry.resolve(list, { ...external, pinned: true }, null).marker,
      50,
    );
    strip.regular[axis] = 30;
    assert.equal(target(225).targetIndex, 4);
    assert.equal(target(225).marker, 130);
    move();
    assert.equal(target(245).targetIndex, 4);
    assert.equal(target(245).marker, 130);
    assert.equal(target(Number.NaN), null);
    assert.deepEqual(target(), {
      targetIndex: 6,
      translation: null,
      marker: 210,
      preview: { index: 5, position: "after" },
    });
  });
}

test("local drag tracks the grip after layout changes and rejects stale source rows", () => {
  const { geometry, list, strip, rows } = createList();
  const drag = (pointer) => geometry.resolve(list, local, "a", pointer);
  assert.equal(drag(190), null);
  assert.ok(geometry.capture(list, local.id, { tabId: "a", pointer: 188 }));
  assert.deepEqual(drag(193), {
    targetIndex: null,
    marker: null,
    translation: 5,
    preview: null,
  });
  assert.equal(drag(90).translation, 0);
  assert.deepEqual(drag(380), {
    targetIndex: 5,
    marker: 200,
    translation: 120,
    preview: { index: 5, position: "after" },
  });
  strip.regular.scrollTop = 10;
  assert.equal(drag(193).translation, 15);
  geometry.capture(list, local.id, {
    tabId: "a",
    pointer: 211,
    preservePointerOffset: true,
  });
  assert.equal(drag(193).translation, 5);
  strip.tabs.reverse();
  assert.equal(drag(193), null);
  strip.tabs.reverse();
  strip.tabs[2].pinned = true;
  assert.equal(drag(193), null);
  strip.tabs[2].pinned = false;
  geometry.clear();
  assert.equal(drag(193), null);
  rows.pop();
  assert.equal(
    geometry.capture(list, local.id, { tabId: "a", pointer: 188 }),
    false,
  );
  assert.equal(geometry.resolve(list, external, null, 200), null);
});

test("out-of-order pinned tabs invalidate local and external drag geometry", () => {
  const { geometry, list, strip } = createList();
  const grip = { tabId: "p", pointer: 110 };
  const pinned = { ...local, pinned: true };
  assert.ok(geometry.capture(list, pinned.id, grip));
  strip.tabs.reverse();
  assert.equal(geometry.capture(list, pinned.id, grip), false);
  assert.equal(geometry.resolve(list, pinned, "p", 120), null);
  strip.tabs.reverse();
  assert.equal(geometry.resolve(list, pinned, "p", 120), null);
  strip.tabs[3].pinned = true;
  assert.equal(geometry.resolve(list, external, null, 200), null);
});

test("collapsed group members do not extend the visible drag range", () => {
  const { geometry, list, strip, rows } = createList();
  for (const index of [2, 3, 5]) strip.tabs[index].multiselected = true;
  const group = { ...local, count: 3 };
  const grip = { tabId: "b", pointer: 230 };
  geometry.capture(list, group.id, grip);
  rows[2].getBoundingClientRect = () => ({ top: 180, height: 0 });
  rows[3].getBoundingClientRect = () => ({ top: 180, height: 40 });
  rows[4].getBoundingClientRect = () => ({ top: 220, height: 40 });
  rows[5].getBoundingClientRect = () => ({ top: 300, height: 0 });
  geometry.capture(list, group.id, { ...grip, preservePointerOffset: true });
  assert.equal(geometry.resolve(list, group, "b", 205).translation, 15);
  const end = geometry.resolve(list, group, "b", 350);
  assert.equal(end.translation, 40);
  assert.equal(end.marker, 120);
  assert.deepEqual(end.preview, { index: 4, position: "after" });
});

test("an external drop can append into a newly displayed empty pinned partition", () => {
  const { geometry, list, strip, rows } = createList();
  strip.tabs.splice(0, 2);
  rows.splice(0, 2);
  const pinned = { ...external, pinned: true };
  assert.deepEqual(geometry.resolve(list, pinned, null), {
    targetIndex: 0,
    translation: null,
    preview: null,
    marker: 0,
  });
  assert.equal(geometry.resolve(list, pinned, null, 340).targetIndex, 0);
});

function createFocusFixture() {
  const calls = [];
  const timers = [];
  const pending = [];
  const tabs = [{ id: "a" }, { id: "b", selected: true }];
  const view = {
    setTimeout(fn) {
      timers.push(fn);
      return timers.length;
    },
    clearTimeout(id) {
      calls.push(["cancel", id]);
    },
  };
  const document = { activeElement: null, defaultView: view };
  const root = {
    ownerDocument: document,
    contains: (node) => Boolean(node?.isConnected),
  };
  const button = (name) => ({
    isConnected: true,
    focus() {
      document.activeElement = this;
      calls.push(["focus", name]);
    },
    scrollIntoView() {
      calls.push(["scroll", name]);
    },
  });
  const focus = createTabFocus({
    root: () => root,
    tabs: () => tabs,
    setRoving: (id) => calls.push(["roving", id]),
    releaseHolds: () => calls.push(["release"]),
    reportAsyncError: (work) => pending.push(work),
  });
  return {
    focus,
    document,
    tabs,
    calls,
    timers,
    button,
    flush: () => Promise.all(pending),
  };
}

test("tab focus survives moving a button between partitions in the same flush", async () => {
  const { focus, button, calls } = createFocusFixture();
  const old = focus.registerTabButton(button("old"), "a");
  const work = focus.focusTab("a");
  const current = button("new");
  const binding = focus.registerTabButton(current, "a");
  old.destroy();
  await work;
  binding.update("b");
  focus.scrollTab("a");
  focus.scrollTab("b");
  current.isConnected = false;
  focus.scrollTab("b");
  assert.deepEqual(calls, [
    ["roving", "a"],
    ["focus", "new"],
    ["scroll", "new"],
    ["scroll", "new"],
  ]);
});

test("close retry holds focus until reconciliation and uses the live selection", async () => {
  const { focus, button, tabs, document, flush, timers, calls } =
    createFocusFixture();
  focus.registerTabButton(button("a"), "a");
  focus.registerTabButton(button("b"), "b");
  focus.restoreFocusAfterClose("a");
  await flush();
  document.activeElement = null;
  focus.releaseSurfaceFocus();
  tabs.shift();
  timers[0]();
  await flush();
  focus.releaseSurfaceFocus();
  assert.deepEqual(calls, [
    ["roving", "a"],
    ["focus", "a"],
    ["scroll", "a"],
    ["roving", "b"],
    ["focus", "b"],
    ["scroll", "b"],
  ]);
  document.activeElement = null;
  focus.releaseSurfaceFocus();
  assert.deepEqual(calls.slice(-2), [["release"], ["roving", "b"]]);
});

test("cancelled or disposed close retries cannot steal focus or release holds", async () => {
  const { focus, button, flush, timers, calls } = createFocusFixture();
  focus.registerTabButton(button("a"), "a");
  focus.restoreFocusAfterClose("a");
  focus.cancelDelayedFocus();
  timers[0]();
  focus.restoreFocusAfterClose("a");
  focus.dispose();
  timers[1]();
  await flush();
  focus.releaseSurfaceFocus();
  assert.deepEqual(calls, [
    ["roving", "a"],
    ["cancel", 1],
    ["roving", "a"],
    ["cancel", 2],
  ]);
});
