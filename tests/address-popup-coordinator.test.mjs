// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";
import { onTestFinished, test } from "bun:test";
import { createAddressPopupCoordinator } from "../src/shell/runtime/address-popup-coordinator.ts";

function createFixture() {
  class TestElement {}
  const original = Object.getOwnPropertyDescriptor(globalThis, "Element");
  Object.defineProperty(globalThis, "Element", {
    configurable: true,
    value: TestElement,
  });
  onTestFinished(() => {
    if (original) Object.defineProperty(globalThis, "Element", original);
    else delete globalThis.Element;
  });

  const view = {};
  const document = {
    defaultView: view,
    body: {},
    activeElement: null,
    hasFocus: () => true,
  };
  const input = Object.assign(new TestElement(), {
    focus() {
      document.activeElement = input;
    },
    blur() {
      document.activeElement = document.body;
    },
  });
  const tab = { id: "first", selected: true };
  let contentFocuses = 0;
  const subscribe = () => () => true;
  const popup = createAddressPopupCoordinator({
    view,
    frame: { ownerDocument: document, getAttribute: () => "normal" },
    overlayTarget: {
      querySelector: () => input,
      contains: (node) => node === input,
    },
    targets: {},
    tabs: { subscribe, snapshot: () => ({ tabs: [tab] }) },
    navigation: {
      subscribe,
      snapshot: () => ({ snapshot: { editableAddressValue: "" } }),
      submitAddress() {},
      focusContent() {
        contentFocuses++;
      },
    },
    shell: { setInteractionSuppressed() {} },
    urlbarSuggestions: { query() {}, cancel() {} },
    urlbarCoverage: {
      snapshot: () => ({
        snapshot: { quickActions: ["bookmark", "copy-clean-link"] },
      }),
      invokeQuickAction: async () => false,
    },
    closeCustomizeSession() {},
    onFatalError(error) {
      throw error;
    },
  });
  onTestFinished(() => popup.dispose());
  return { popup, document, input, tab, contentFocuses: () => contentFocuses };
}

test("a refused native handoff restores content focus while copy stays in the editor", async () => {
  const f = createFixture();
  assert.ok(f.popup.open("ctrl-l"));
  assert.equal(await f.popup.invokeQuickAction("copy-clean-link"), false);
  assert.equal(f.document.activeElement, f.input);
  assert.equal(f.contentFocuses(), 0);
  assert.equal(await f.popup.invokeQuickAction("bookmark"), false);
  assert.equal(f.popup.isVisible(), false);
  assert.equal(f.contentFocuses(), 1);
});

test("a late refusal never takes focus from another control, tab or window", async () => {
  const f = createFixture();
  const refuseAfter = async (change) => {
    assert.ok(f.popup.open("ctrl-l"));
    const pending = f.popup.invokeQuickAction("bookmark");
    change();
    assert.equal(await pending, false);
    assert.equal(f.contentFocuses(), 0);
  };
  await refuseAfter(() => {
    f.document.activeElement = {};
  });
  await refuseAfter(() => {
    f.tab.id = "second";
  });
  await refuseAfter(() => {
    assert.ok(f.popup.open("ctrl-l"));
    assert.ok(f.popup.closeForEnvironment());
  });
  await refuseAfter(() => {
    f.document.hasFocus = () => false;
  });
});
