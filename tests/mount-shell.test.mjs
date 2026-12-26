// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";
import { mock, test } from "bun:test";
import { createUnavailableToolbarWidgetsSnapshot } from "../src/app/toolbar-widgets-state.ts";
import * as contracts from "../src/shell/runtime/contracts.ts";

// Exercise the real mount rollback without a browser DOM or Svelte renderer.
const subscribe = () => () => true;
const stub = () => ({
  subscribeAddressPopupOpen: subscribe,
  subscribeContextMenu: subscribe,
  subscribePopup: subscribe,
  dispose() {},
});
for (const [file, name] of [
  ["bookmark", "Bookmarks"],
  ["browser-tools", "Tools"],
  ["download", "Downloads"],
  ["navigation", "Navigation"],
  ["tab", "Tabs"],
  ["urlbar-coverage", "UrlbarCoverage"],
  ["urlbar-suggestions", "UrlbarSuggestions"],
  ["window-controls", "WindowControls"],
]) {
  mock.module(`../src/app/${file}-state.ts`, () => ({
    [`createBrowser${name}StateAdapter`]: stub,
  }));
}
const mountContracts = {
  ...contracts,
  validateMounts() {},
  getFocusableOrigin: () => null,
};
mock.module("../src/shell/runtime/contracts.ts", () => mountContracts);
mock.module("../src/shell/runtime/address-popup-coordinator.ts", () => ({
  createAddressPopupCoordinator: () => ({
    controller: { subscribe },
    dispose() {},
    isVisible: () => false,
  }),
}));
mock.module("svelte", () => ({
  mount: () => ({}),
  flushSync() {},
  unmount() {},
}));
const { mountShellApp } = await import("../src/shell/runtime/mount-shell.ts");

function fixture({ failAt, removeError, disconnectError } = {}) {
  const events = new Map();
  const reported = [];
  const failure = new Error("injected registration failure");
  const target = (name) => ({
    addEventListener(type, listener, options) {
      events.set(`${name}:${type}`, { listener, options });
      if (name === failAt) throw failure;
    },
    removeEventListener(type, listener, options) {
      const key = `${name}:${type}`;
      const recorded = events.get(key);
      if (recorded?.listener === listener && recorded.options === options)
        events.delete(key);
      if (removeError && type === "blur") throw removeError;
    },
  });
  const queries = [target("first media query"), target("second media query")];
  const view = {
    ...target("window"),
    matchMedia: () => queries.shift(),
    MutationObserver: class {
      observe() {
        events.set("observer", this);
        if (failAt === "observer") throw failure;
      }
      disconnect() {
        events.delete("observer");
        if (disconnectError) throw disconnectError;
      }
    },
  };
  const frame = {
    ...target("frame"),
    ownerDocument: { defaultView: view },
    style: { setProperty() {}, removeProperty() {} },
    getAttribute: () => "normal",
    setAttribute() {},
    toggleAttribute() {},
    removeAttribute() {},
  };
  const node = () => ({
    childNodes: [],
    setAttribute() {},
    replaceChildren() {},
  });
  const mount = () =>
    mountShellApp({
      frame,
      targets: { top: node(), left: node(), right: node(), bottom: node() },
      overlayTarget: node(),
      onFatalError: assert.fail,
      onUnmountError: (error) => reported.push(error),
      windowKind: "normal",
      toolbarWidgets: {
        edit() {},
        invoke() {},
        snapshot: createUnavailableToolbarWidgetsSnapshot,
        subscribe,
        subscribePopup: subscribe,
      },
    });
  return { events, failure, mount, reported };
}

test("normal unmount removes window, frame, observer and media listeners once", () => {
  const { events, mount } = fixture();
  const dispose = mount();
  assert.ok(events.has("window:draggableregionleftmousedown"));
  assert.ok(events.has("window:mouseup"));
  assert.equal(dispose(), true);
  assert.equal(events.size, 0);
  assert.equal(dispose(), false);
});

test("rollback removes both media listeners if the second throws after attaching", () => {
  const { events, failure, mount } = fixture({ failAt: "second media query" });
  assert.throws(mount, failure);
  assert.equal(events.size, 0);
});

for (const failAt of ["observer", "frame"]) {
  test(`rollback after ${failAt} failure drains all subscriptions and reports the first cleanup error`, () => {
    const removeError = new Error("listener removal");
    const disconnectError = new Error("observer disconnect");
    const { events, failure, mount, reported } = fixture({
      failAt,
      removeError,
      disconnectError,
    });
    assert.throws(mount, (error) => error === failure);
    assert.equal(events.size, 0);
    assert.deepEqual(reported, [
      failAt === "frame" ? removeError : disconnectError,
    ]);
  });
}
