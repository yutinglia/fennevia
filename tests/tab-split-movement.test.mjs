// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";
import { test } from "bun:test";
import {
  findTabGroupMoveIndex,
  findTabMoveIndex,
  getTabDragIds,
  getTabStripKeyAction,
  isCollapsedDragMember,
  isTabInDragGroup,
  resolveExternalTabDropIndex,
  resolveTabDragShift,
  resolveTabDropIndex,
  resolveTabDropPreview,
} from "../src/app/tab-strip.ts";

const tabs = [
  { id: "x", pinned: false },
  { id: "a", pinned: false, split: { id: "pair", side: 0 } },
  { id: "b", pinned: false, split: { id: "pair", side: 1 } },
  { id: "y", pinned: false },
];
const mids = [10, 30, 50, 70];

test("dragging a multiselection includes both sides of every selected split in native order", () => {
  const selected = [
    { id: "p", pinned: true, multiselected: true },
    tabs[1],
    { ...tabs[2], multiselected: true },
    tabs[3],
    { ...tabs[0], multiselected: true },
  ];
  for (const handle of ["x", "b"]) {
    const moving = getTabDragIds(selected, handle);
    assert.deepEqual([...moving], ["a", "b", "x"]);
    assert.ok(isTabInDragGroup(selected, handle, "a"));
    assert.ok(isCollapsedDragMember(selected, handle, "a"));
    assert.equal(isCollapsedDragMember(selected, handle, handle), false);
  }
  const moving = getTabDragIds(selected, "x");
  assert.equal(resolveTabDragShift(selected, "x", 1, 1, moving, 4), null);
  assert.equal(resolveTabDragShift(selected, "x", 1, 3, moving, 4), "down");
  assert.deepEqual(resolveTabDropPreview(selected, "x", 1, moving), {
    index: 3,
    position: "before",
  });
  // Only the handle remains painted. Ignore both partners' stale midpoints.
  assert.equal(
    resolveTabDropIndex(selected, "x", [10, 30, 50, 70, 90], 20, moving),
    3,
  );
  assert.deepEqual([...getTabDragIds(selected, "a")], ["a", "b"]);
  assert.deepEqual([...getTabDragIds(selected, "y")], ["y"]);
  assert.deepEqual([...getTabDragIds(selected, "p")], ["p"]);
  assert.equal(getTabDragIds(selected, null).size, 0);
  assert.equal(getTabDragIds(selected, "closed").size, 0);
});

test("drop previews respect both edges of a split and ignore drops on the other side", () => {
  for (const [id, target, position] of [
    ["x", 2, "after"],
    ["y", 1, "before"],
  ]) {
    const index = resolveTabDropIndex(tabs, id, mids, 40);
    assert.equal(index, target);
    assert.deepEqual(resolveTabDropPreview(tabs, id, index), {
      index: target,
      position,
    });
  }
  for (const id of ["a", "b"]) {
    assert.equal(resolveTabDropIndex(tabs, id, mids, 40), null);
    assert.equal(resolveTabDropIndex(tabs, id, mids, 0), 0);
    assert.equal(resolveTabDropIndex(tabs, id, mids, 80), 3);
  }
  assert.equal(resolveExternalTabDropIndex(tabs, mids, 39, false), 1);
  assert.equal(resolveExternalTabDropIndex(tabs, mids, 41, false), 3);
  assert.equal(resolveExternalTabDropIndex(tabs, mids, 41, true), 0);
});

test("reorder shortcuts move either side from the start of its split and skip neighboring pairs", () => {
  assert.equal(findTabMoveIndex(tabs, "x", 1), 2);
  assert.equal(findTabMoveIndex(tabs, "y", -1), 1);
  assert.equal(findTabGroupMoveIndex(tabs, ["x", "b"], 1), 1);
  const modifiers = {
    ctrlKey: true,
    shiftKey: true,
    metaKey: false,
    altKey: false,
  };
  for (const id of ["a", "b"]) {
    for (const [key, targetIndex] of [
      ["ArrowUp", 0],
      ["ArrowDown", 2],
      ["Home", 0],
      ["End", 2],
    ]) {
      assert.deepEqual(
        getTabStripKeyAction(tabs, id, key, "ltr", "vertical", modifiers),
        { type: "move", tabId: "a", targetIndex },
      );
    }
  }
  const selected = tabs.map((tab) => ({
    ...tab,
    multiselected: tab.id === "b" || tab.id === "y",
  }));
  assert.deepEqual(
    getTabStripKeyAction(
      selected,
      "b",
      "ArrowUp",
      "ltr",
      "vertical",
      modifiers,
    ),
    { type: "move", tabId: "b", targetIndex: 0 },
  );
  assert.equal(
    getTabStripKeyAction(selected, "b", "End", "ltr", "vertical", modifiers),
    null,
  );
  assert.deepEqual(
    getTabStripKeyAction(tabs, "a", "ArrowDown", "ltr", "vertical"),
    { type: "select", tabId: "b" },
  );
});
