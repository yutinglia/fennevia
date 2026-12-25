// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";
import { test } from "bun:test";
import {
  createEdgeShellController,
  edgeNames,
} from "../src/app/edge-surfaces.ts";
import {
  findEnabledWidgetEdge,
  panelEnabledFor,
} from "../src/shell/runtime/panel-layout.ts";
import { invokeToolbarWidget } from "../src/shell/runtime/widget-popup.ts";

test("health, reveal and customization share optional panel availability", () => {
  const snapshot = {
    layout: { top: [], left: [], right: [], bottom: [] },
    panels: {
      leftPanelEnabled: true,
      rightPanelEnabled: false,
      bottomPanelEnabled: true,
    },
  };
  assert.equal(panelEnabledFor(snapshot, "top"), true);
  assert.equal(panelEnabledFor(snapshot, "left"), false);
  assert.equal(panelEnabledFor(snapshot, "left", true), true);
  assert.equal(panelEnabledFor(snapshot, "right", true), false);
  assert.equal(findEnabledWidgetEdge(snapshot, "bookmarks"), undefined);
  const group = {
    type: "container",
    children: [{ type: "item", projectId: "bookmarks" }],
  };
  snapshot.layout.right.push(group);
  assert.equal(findEnabledWidgetEdge(snapshot, "bookmarks"), undefined);
  snapshot.panels.rightPanelEnabled = true;
  assert.equal(findEnabledWidgetEdge(snapshot, "bookmarks"), "right");
  snapshot.layout.right = [];
  snapshot.layout.bottom.push(group);
  assert.equal(findEnabledWidgetEdge(snapshot, "bookmarks"), "bottom");
  assert.equal(findEnabledWidgetEdge(undefined, "bookmarks"), undefined);
});

function popupFixture() {
  const listeners = new Set();
  const emit = (open, handle = "fixture") => {
    for (const notify of [...listeners]) notify(open, handle);
  };
  const widgets = {
    invoke: async () => {
      emit(true);
      return true;
    },
    subscribePopup(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  const shell = createEdgeShellController();
  const invoke = (edge) =>
    invokeToolbarWidget(shell, edge, widgets, "fixture", {}, {});
  return { shell, widgets, emit, invoke, listeners };
}

test("closing a Firefox widget releases its actual edge in both single-panel modes", async () => {
  for (const mode of ["single-dynamic", "single-reserved"]) {
    for (const edge of edgeNames) {
      const { shell, emit, invoke, listeners } = popupFixture();
      shell.setPanelDodgeMode(mode);
      const other = edge === "right" ? "left" : "right";
      await invoke(edge);
      assert.equal(shell.snapshot().surfaces[edge].phase, "popup-held");
      assert.equal(shell.revealFromKeyboard(other), false);
      emit(false);
      assert.equal(listeners.size, 0);
      assert.equal(shell.snapshot().surfaces[edge].holds.popup, false);
      assert.equal(shell.revealFromKeyboard(other), true);
      shell.dispose();
    }
  }
});

test("popup replacement, toggle and overlapping owners do not clear each other's holds", async () => {
  const { shell, widgets, emit, invoke, listeners } = popupFixture();
  await invoke("left");
  shell.setPopupHeld("left", true, "tab-menu");
  widgets.invoke = async () => {
    emit(false);
    assert.equal(shell.snapshot().surfaces.bottom.holds.popup, true);
    emit(true);
    return true;
  };
  await invoke("bottom");
  assert.equal(shell.snapshot().surfaces.left.holds.popup, true);
  shell.setPopupHeld("left", false, "tab-menu");
  assert.equal(shell.snapshot().surfaces.left.holds.popup, false);
  shell.setPopupHeld("bottom", false, "browser-tool");
  assert.equal(shell.snapshot().surfaces.bottom.holds.popup, true);
  widgets.invoke = async () => {
    emit(false);
    return true;
  };
  await invoke("bottom");
  assert.equal(shell.snapshot().surfaces.bottom.holds.popup, false);
  assert.equal(listeners.size, 0);
  shell.dispose();
});

test("failed opens, late settlement and suspension leave no stuck holds", async () => {
  const { shell, widgets, emit, invoke, listeners } = popupFixture();
  widgets.invoke = async () => false;
  await invoke("right");
  assert.equal(shell.snapshot().surfaces.right.holds.popup, false);
  widgets.invoke = async () => {
    throw new Error("failed");
  };
  await assert.rejects(invoke("left"), /failed/u);
  assert.equal(shell.snapshot().surfaces.left.holds.popup, false);
  shell.setPopupHeld("left", true, "browser-tool");
  shell.setEnabled(false);
  shell.setEnabled(true);
  shell.setPopupHeld("left", true);
  shell.setPopupHeld("left", false);
  assert.equal(shell.snapshot().surfaces.left.holds.popup, false);
  widgets.invoke = async () => {
    emit(true);
    shell.dispose();
    return false;
  };
  await invoke("bottom");
  assert.equal(listeners.size, 0);
});
