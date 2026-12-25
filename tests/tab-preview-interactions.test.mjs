// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";
import { test } from "bun:test";
import { createTabPreviewControls } from "../src/shell/features/tabs/tab-preview.ts";

function eventHost() {
  const listeners = new Map();
  return {
    listeners,
    addEventListener(type, listener, { capture = false } = {}) {
      listeners.set(type, { listener, capture });
    },
    removeEventListener(type, listener, { capture = false } = {}) {
      const current = listeners.get(type);
      assert.equal(current?.listener, listener);
      assert.equal(current?.capture, capture);
      listeners.delete(type);
    },
    emit(type, target, event) {
      listeners
        .get(type)
        ?.listener({ type, target, isTrusted: true, ...event });
    },
  };
}

function setup(adapter = {}) {
  const calls = [];
  const view = eventHost();
  const strip = { ...eventHost(), ownerDocument: { defaultView: view } };
  const controls = createTabPreviewControls({
    tabs: {
      previewTab(id, node) {
        calls.push(["show", id, node]);
        return id !== "declined";
      },
      stopPreview: (node) => calls.push(["stop", node]),
      ...adapter,
    },
    setPreviewTabId: (id) => calls.push(["title", id]),
    onFatalError: (error) => calls.push(["fatal", error]),
  });
  const detach = controls.attach(strip);
  const button = { matches: (selector) => selector === ":focus-visible" };
  const binding = controls.registerTabButton(button, "a");
  const hover = (node = button, event) =>
    strip.emit("pointerenter", node, {
      pointerType: "mouse",
      buttons: 0,
      ...event,
    });
  return { calls, view, strip, controls, detach, button, binding, hover };
}

test("only trusted mouse hover and visible focus on a registered tab request a preview", () => {
  const { calls, strip, controls, button, hover } = setup();
  const other = { matches: () => false };
  controls.registerTabButton(other, "declined");
  for (const { capture } of strip.listeners.values())
    assert.equal(capture, true);
  hover({});
  hover(button, { isTrusted: false });
  hover(button, { pointerType: "touch" });
  hover(button, { pointerType: "pen" });
  hover(button, { buttons: 1 });
  strip.emit("focus", button, { isTrusted: false });
  strip.emit("focus", other);
  assert.deepEqual(calls, []);
  hover(other);
  assert.deepEqual(calls, [["show", "declined", other]]);
});

test("late events and disposal of a replaced button cannot dismiss the new preview", () => {
  const { calls, strip, controls, button, binding, hover } = setup();
  hover();
  strip.emit("focus", button);
  strip.emit("pointerleave", {});
  const next = { matches: () => true };
  controls.registerTabButton(next, "a");
  strip.emit("focus", next);
  strip.emit("pointerleave", button);
  binding.destroy();
  hover();
  assert.deepEqual(calls.at(-1), ["title", "a"]);
  strip.emit("blur", next);
  assert.deepEqual(calls, [
    ["show", "a", button],
    ["title", "a"],
    ["stop", button],
    ["title", null],
    ["show", "a", next],
    ["title", "a"],
    ["stop", next],
    ["title", null],
  ]);
});

test("a preview ends on leave, host reuse, removal or strip teardown", () => {
  const { calls, strip, view, binding, button, detach, hover, controls } =
    setup();
  hover();
  strip.emit("pointerleave", button);
  hover();
  binding.update("b");
  hover();
  binding.destroy();
  controls.registerTabButton(button, "c");
  hover();
  detach();
  controls.stop();
  assert.equal(strip.listeners.size + view.listeners.size, 0);
  assert.deepEqual(
    calls,
    ["a", "a", "b", "c"].flatMap((id) => [
      ["show", id, button],
      ["title", id],
      ["stop", button],
      ["title", null],
    ]),
  );
});

test("dismissal works with focus outside the strip and restores the title once", () => {
  const { calls, view, button, controls, hover } = setup();
  for (const type of ["keydown", "pointerdown", "dragstart", "blur"]) {
    hover();
    view.emit("keydown", {}, { key: "Tab" });
    assert.equal(calls.length, 2);
    view.emit(type, {}, { key: "Escape" });
    assert.deepEqual(calls.splice(2), [
      ["stop", button],
      ["title", null],
    ]);
    calls.length = 0;
    controls.stop();
  }
});

test("adapter errors reach the fatal boundary without leaving a suppressed title", () => {
  const error = new Error("preview");
  const start = setup({
    previewTab() {
      throw error;
    },
  });
  start.hover();
  assert.deepEqual(start.calls, [["fatal", error]]);
  const end = setup({
    stopPreview() {
      throw error;
    },
  });
  end.hover();
  end.controls.stop();
  end.controls.stop();
  assert.deepEqual(end.calls.slice(2), [
    ["fatal", error],
    ["title", null],
  ]);
});
