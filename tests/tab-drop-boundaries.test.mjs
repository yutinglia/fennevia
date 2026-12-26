// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";
import { test } from "bun:test";

import {
  resolveTabDropIndex,
  resolveTabDropPreview,
} from "../src/app/tab-strip.ts";
import { createTabDragGeometry } from "../src/shell/features/tabs/tab-drag-geometry.ts";

test("a multi-tab drag at the pinned end marks the last stationary pinned row", () => {
  const tabs = [
    { id: "first", pinned: true, multiselected: true },
    { id: "middle", pinned: true },
    { id: "last", pinned: true, multiselected: true },
    { id: "regular", pinned: false },
  ];
  // The other partition can be scrolled independently of the drop slot.
  const target = resolveTabDropIndex(tabs, "first", [20, 60, 0, -200], 80);
  assert.equal(target, 2);
  assert.deepEqual(resolveTabDropPreview(tabs, "first", target), {
    index: 1,
    position: "after",
  });
});

test("moving an entire partition never shows a marker on the opposite side", () => {
  const tabs = [
    { id: "p", pinned: true, multiselected: true },
    { id: "q", pinned: true, multiselected: true },
    { id: "a", pinned: false, multiselected: true },
    { id: "b", pinned: false, multiselected: true },
  ];
  assert.equal(resolveTabDropPreview(tabs, "p", 1), null);
  assert.equal(resolveTabDropPreview(tabs, "b", 2), null);
});

test("a regular partition with no visible tabs uses its own bounds and folded headings", () => {
  const rect = (top, height) => ({
    getBoundingClientRect: () => ({ top, bottom: top + height, height }),
  });
  const pinned = rect(0, 40);
  const headings = [];
  const regular = {
    ...rect(50, 80),
    querySelector: (selector) =>
      selector.includes("data-fennevia-tab-group") ? headings[0] : null,
  };
  const list = {
    ...rect(0, 130),
    querySelectorAll: () => [pinned, ...headings],
  };
  const tabs = [{ id: "pinned", pinned: true }];
  const geometry = createTabDragGeometry(() => ({
    horizontal: false,
    tabs,
    pinned,
    regular,
  }));
  const external = {
    id: "drag",
    source: "other-window",
    pinned: false,
    count: 1,
  };
  assert.deepEqual(geometry.resolve(list, external, null, 60), {
    targetIndex: 1,
    marker: 50,
    translation: null,
    position: null,
  });
  geometry.clear();
  for (let i = 0; i < 4; i++) {
    headings.push(rect(50 + i * 34, 30));
    const group = { id: String(i), collapsed: true, visible: false };
    tabs.push(
      { id: `a${i}`, pinned: false, group },
      { id: `b${i}`, pinned: false, group },
    );
  }
  assert.equal(geometry.itemSize(regular, false), 30);
  assert.ok(geometry.capture(list, "drag"));
  assert.equal(geometry.itemSize(regular, false), 30);
});
