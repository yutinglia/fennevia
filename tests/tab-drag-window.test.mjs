// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";
import { test } from "bun:test";

import { TAB_DRAG_MIME_TYPE } from "../src/app/tab-state.ts";
import { attachTabDragWindow } from "../src/shell/features/tabs/tab-drag-window.ts";

const external = {
  source: "other-window",
  id: "drag",
  pinned: false,
  count: 1,
};
const local = { ...external, source: "same-window" };

function eventTarget() {
  const listeners = new Map();
  return {
    listeners,
    addEventListener(type, listener, capture = false) {
      assert.equal(capture, type !== "blur");
      assert.ok(!listeners.has(type));
      listeners.set(type, listener);
    },
    removeEventListener(type, listener, capture = false) {
      assert.equal(capture, type !== "blur");
      assert.equal(listeners.get(type), listener);
      listeners.delete(type);
    },
  };
}

function setup(active = external, onAttach) {
  const calls = [];
  const view = eventTarget();
  const frame = {};
  const node = {
    ...eventTarget(),
    ownerDocument: { defaultView: view },
    closest: () => frame,
  };
  const endings = new Set();
  onAttach?.({ node, view, endings, calls });
  const detach = attachTabDragWindow(node, {
    tabs: {
      subscribeDragEnd(listener) {
        endings.add(listener);
        return () => endings.delete(listener);
      },
    },
    inspectActiveDrag: () => {
      calls.push("inspect");
      return active;
    },
    stopDragScroll: () => calls.push("stop"),
    onScroll: () => calls.push("scroll"),
    onPreview: (drag, mode) => calls.push([mode, drag]),
    onDrop: (drag) => calls.push(["drop", drag]),
    onExit: (id) => calls.push(["exit", id]),
    onDragEnd: (event) => calls.push(event),
  });
  function send(type, path = [], overrides = {}) {
    const event = {
      type,
      relatedTarget: null,
      dataTransfer: { types: [TAB_DRAG_MIME_TYPE], dropEffect: "none" },
      composedPath: () => path,
      preventDefault: () => calls.push("prevent"),
      stopPropagation: () => calls.push("stopPropagation"),
      ...overrides,
    };
    view.listeners.get(type)(event);
    return event;
  }
  return { calls, send, detach, endings, frame, node, view };
}

test("the strip owns dragover and the entire shell owns its drops", () => {
  const { calls, send, node, frame } = setup();
  const list = [{}, node, frame];
  send("dragover", list);
  send("dragover", [node, frame]);
  send("drop", list);
  send("drop", [{}, frame]);
  assert.deepEqual(calls, []);
  send("dragenter", list);
  send("dragover", [{}, frame]);
  assert.deepEqual(calls, [
    "inspect",
    ["hold", external],
    "inspect",
    ["clear", external],
  ]);
});

test("ordinary transfers and stale markers leave content untouched", () => {
  const active = setup();
  const stale = setup(null);
  for (const type of ["dragenter", "dragover", "drop"]) {
    active.send(type, [], { dataTransfer: null });
    active.send(type, [], { dataTransfer: { types: ["text/plain"] } });
    assert.equal(stale.send(type).dataTransfer.dropEffect, "none");
  }
  assert.deepEqual(active.calls, []);
  assert.deepEqual(stale.calls, ["inspect", "inspect", "inspect"]);
});

for (const drag of [external, local]) {
  test(`content accepts an active ${drag.source} tab move`, () => {
    const { calls, send } = setup(drag);
    send("dragenter");
    assert.deepEqual(
      calls.splice(0),
      drag === external ? ["inspect", "stop", ["append", drag]] : ["inspect"],
    );
    assert.equal(send("dragover").dataTransfer.dropEffect, "move");
    assert.deepEqual(calls.splice(0), [
      "inspect",
      "stop",
      [drag === external ? "append" : "clear", drag],
      "prevent",
      "stopPropagation",
    ]);
    send("drop");
    assert.deepEqual(calls, [
      "inspect",
      "prevent",
      "stopPropagation",
      ["drop", drag],
    ]);
  });
}

test("a pass through the window can end at the source or on a real exit", () => {
  const { calls, send, endings, frame } = setup();
  send("dragenter", [frame]);
  send("dragleave", [], { relatedTarget: frame });
  for (const end of endings) end(external.id);
  send("dragleave");
  assert.deepEqual(calls, [
    "inspect",
    ["hold", external],
    ["exit", external.id],
    "stop",
    ["exit", undefined],
  ]);
});

test("partial attachment rolls back the window and drag subscription", () => {
  let partial;
  const failure = new Error("scroll listener");
  assert.throws(
    () =>
      setup(external, (targets) => {
        partial = targets;
        const add = targets.node.addEventListener;
        targets.node.addEventListener = (...args) => {
          add(...args);
          throw failure;
        };
      }),
    failure,
  );
  assert.deepEqual(partial.calls, ["stop"]);
  assert.equal(partial.endings.size, 0);
  assert.equal(partial.node.listeners.size, 0);
  assert.equal(partial.view.listeners.size, 0);
});

test("detach stops scrolling and releases all listeners and the source subscription", () => {
  const { calls, send, endings, node, view, detach } = setup();
  node.listeners.get("scroll")();
  send("blur");
  const event = send("dragend");
  detach();
  assert.deepEqual(calls, ["scroll", "stop", event, "stop"]);
  assert.equal(endings.size, 0);
  assert.equal(node.listeners.size, 0);
  assert.equal(view.listeners.size, 0);
});
