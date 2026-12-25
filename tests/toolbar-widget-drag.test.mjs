import assert from "node:assert/strict";
import { test } from "bun:test";

import {
  clearToolbarWidgetDrag,
  copyToolbarWidgetDragSource,
  createToolbarWidgetDropEdit,
  getActiveToolbarWidgetDrag,
  resolveToolbarWidgetDragAutoScrollDelta,
  resolveToolbarWidgetDragImageOffset,
  resolveToolbarWidgetDragPreviewSize,
  resolveWidgetInsertBefore,
  serializeToolbarWidgetDrag,
  startToolbarWidgetDrag,
  subscribeToolbarWidgetDrag,
  toolbarWidgetDragMimeType,
} from "../src/app/toolbar-widget-drag.ts";

test("drag payload is opaque layout or palette state without widget ids", () => {
  const palette = startToolbarWidgetDrag({
    token: "palette-3",
    type: "palette",
  });
  assert.deepEqual(getActiveToolbarWidgetDrag(), palette);
  assert.equal(
    serializeToolbarWidgetDrag(palette),
    JSON.stringify({ token: "palette-3", type: "palette" }),
  );
  assert.equal(
    toolbarWidgetDragMimeType,
    "application/x-fennevia-toolbar-widget",
  );
  for (const source of [
    null,
    { id: "home-button", type: "widget" },
    { index: 0, type: "zone", zone: "top" },
    { type: "layout-node", instanceId: "layout-0" },
    { type: "layout-node", instanceId: "layout-1000000" },
  ]) {
    assert.throws(
      () => copyToolbarWidgetDragSource(source),
      /FENNEVIA_TOOLBAR_WIDGET_DRAG_SOURCE_INVALID/u,
    );
  }
  assert.throws(
    () =>
      copyToolbarWidgetDragSource({ token: "Home-Button", type: "palette" }),
    /FENNEVIA_TOOLBAR_WIDGET_DRAG_SOURCE_INVALID/u,
  );
  clearToolbarWidgetDrag();
  assert.equal(getActiveToolbarWidgetDrag(), null);
});

test("drag lifecycle notifies every target so stale hover feedback can clear", () => {
  clearToolbarWidgetDrag();
  const transitions = [];
  const unsubscribe = subscribeToolbarWidgetDrag((source) => {
    transitions.push(source?.type ?? null);
  });

  startToolbarWidgetDrag({ token: "palette-2", type: "palette" });
  clearToolbarWidgetDrag();
  unsubscribe();
  startToolbarWidgetDrag({ token: "palette-3", type: "palette" });
  clearToolbarWidgetDrag();

  assert.deepEqual(transitions, [null, "palette", null]);
});

test("insert-before uses item midpoints on both axes", () => {
  assert.equal(resolveWidgetInsertBefore([10, 30, 50], 9), 0);
  assert.equal(resolveWidgetInsertBefore([10, 30, 50], 10), 1);
  assert.equal(resolveWidgetInsertBefore([10, 30, 50], 49), 2);
  assert.equal(resolveWidgetInsertBefore([10, 30, 50], 50), 3);
  assert.equal(resolveWidgetInsertBefore([], 0), 0);
  assert.equal(resolveWidgetInsertBefore([10], Number.NaN), null);
  assert.equal(resolveWidgetInsertBefore([Number.NaN], 0), null);
});

test("drag previews stay bounded and axis-aware", () => {
  assert.deepEqual(resolveToolbarWidgetDragPreviewSize("control", "row"), {
    blockSize: 44,
    inlineSize: 168,
  });
  assert.deepEqual(resolveToolbarWidgetDragPreviewSize("layout", "column"), {
    blockSize: 52,
    inlineSize: 220,
  });
  assert.deepEqual(resolveToolbarWidgetDragPreviewSize("space", "row"), {
    blockSize: 32,
    inlineSize: 32,
  });
});

test("drag image offsets preserve a clamped pointer-relative anchor", () => {
  const bounds = { height: 100, left: 10, top: 20, width: 200 };
  const preview = { blockSize: 50, inlineSize: 100 };
  assert.deepEqual(
    resolveToolbarWidgetDragImageOffset(110, 70, bounds, preview),
    { x: 50, y: 25 },
  );
  assert.deepEqual(
    resolveToolbarWidgetDragImageOffset(-100, 500, bounds, preview),
    { x: 0, y: 50 },
  );
  assert.equal(
    resolveToolbarWidgetDragImageOffset(Number.NaN, 0, bounds, preview),
    null,
  );
  assert.equal(
    resolveToolbarWidgetDragImageOffset(0, 0, { ...bounds, width: 0 }, preview),
    null,
  );
});

test("drag autoscroll accelerates only inside bounded edge bands", () => {
  assert.equal(resolveToolbarWidgetDragAutoScrollDelta(100, 100, 500), -18);
  assert.equal(resolveToolbarWidgetDragAutoScrollDelta(124, 100, 500), -9);
  assert.equal(resolveToolbarWidgetDragAutoScrollDelta(300, 100, 500), 0);
  assert.equal(resolveToolbarWidgetDragAutoScrollDelta(476, 100, 500), 9);
  assert.equal(resolveToolbarWidgetDragAutoScrollDelta(500, 100, 500), 18);
  assert.equal(resolveToolbarWidgetDragAutoScrollDelta(0, 10, 10), 0);
  assert.equal(resolveToolbarWidgetDragAutoScrollDelta(Number.NaN, 0, 100), 0);
});

test("invalid drop sources, positions, and revisions cannot create edits", () => {
  const source = { token: "palette-1", type: "palette" };
  const target = {
    insertBefore: 0,
    parentPath: [],
    type: "layout",
    zone: "top",
  };
  assert.equal(createToolbarWidgetDropEdit(null, target, 0), null);
  assert.equal(createToolbarWidgetDropEdit(source, target, -1), null);
  for (const candidate of [
    null,
    { type: "palette" },
    { ...target, type: "zone" },
    { ...target, zone: "center" },
    { ...target, insertBefore: 49 },
    { ...target, insertBefore: -1 },
    { ...target, parentPath: [0, -1] },
    { ...target, parentPath: [0, 0, 0, 0, 0] },
  ]) {
    assert.equal(createToolbarWidgetDropEdit(source, candidate, 0), null);
  }
});

test("recursive layout drags use opaque instance ids and nested paths", () => {
  const layout = Object.freeze({
    bottom: Object.freeze([]),
    left: Object.freeze([]),
    right: Object.freeze([]),
    top: Object.freeze([
      Object.freeze({
        children: Object.freeze([
          Object.freeze({
            instanceId: "layout-2",
            projectId: "back",
            type: "item",
            widget: Object.freeze({}),
          }),
        ]),
        direction: "row",
        instanceId: "layout-1",
        type: "container",
      }),
    ]),
  });
  const source = copyToolbarWidgetDragSource({
    instanceId: "layout-2",
    type: "layout-node",
  });
  assert.equal(
    serializeToolbarWidgetDrag(source),
    JSON.stringify({ instanceId: "layout-2", type: "layout-node" }),
  );
  assert.doesNotMatch(serializeToolbarWidgetDrag(source), /back-button/u);

  assert.deepEqual(
    createToolbarWidgetDropEdit(
      source,
      {
        insertBefore: 0,
        parentPath: [],
        type: "layout",
        zone: "left",
      },
      7,
      layout,
    ),
    {
      from: { path: [0, 0], zone: "top" },
      revision: 7,
      to: { index: 0, parentPath: [], zone: "left" },
      type: "move-node",
    },
  );
  assert.deepEqual(
    createToolbarWidgetDropEdit(
      { token: "palette-3", type: "palette" },
      {
        insertBefore: 1,
        parentPath: [0],
        type: "layout",
        zone: "top",
      },
      7,
      layout,
    ),
    {
      index: 1,
      parentPath: [0],
      revision: 7,
      token: "palette-3",
      type: "add-node",
      zone: "top",
    },
  );
  assert.deepEqual(
    createToolbarWidgetDropEdit(source, { type: "palette" }, 7, layout),
    {
      location: { path: [0, 0], zone: "top" },
      revision: 7,
      type: "remove-node",
    },
  );
  assert.equal(
    createToolbarWidgetDropEdit(
      { instanceId: "layout-99", type: "layout-node" },
      { type: "palette" },
      7,
      layout,
    ),
    null,
  );
});
