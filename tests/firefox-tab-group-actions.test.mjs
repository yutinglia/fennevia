// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";
import { test } from "bun:test";
import {
  createFirefoxBridgeBoundary,
  isFirefoxBridgeError,
  toFirefoxBridgeDiagnostic,
} from "../src/firefox/bridge-boundary.ts";
import { createTabGroupActions } from "../src/firefox/tabs/group-actions.ts";

let sequence = 0;
function fixture(kind = "normal") {
  const calls = [];
  const errors = [];
  const holds = [];
  const listeners = new Set();
  const document = {
    documentURI: "chrome://browser/content/browser.xhtml",
    getElementById(id) {
      if (id === "tab-group-editor") return owner;
      if (id === "fennevia-shell-frame-host") return frame;
      return null;
    },
  };
  const node = (localName) => ({
    localName,
    ownerDocument: document,
    isConnected: true,
  });
  const frame = {
    namespaceURI: "http://www.w3.org/1999/xhtml",
    contains: (element) => element === host,
  };
  const host = {
    ...node("button"),
    namespaceURI: "http://www.w3.org/1999/xhtml",
    edge: "left",
    matches: (selector) =>
      selector ===
      'button[data-fennevia-tab-group][data-fennevia-action="toggle-tab-group"]',
    getBoundingClientRect: () => ({ width: 100, height: 22 }),
    closest(selector) {
      assert.equal(selector, "[data-fennevia-surface-root]");
      return {
        getAttribute: (name) =>
          name === "data-fennevia-edge" ? this.edge : null,
      };
    },
  };
  const group = {
    ...node("tab-group"),
    get label() {
      throw new Error("No label access");
    },
    get color() {
      throw new Error("No color access");
    },
  };
  const tab = { ...node("tab"), group, isOpen: true, splitview: {} };
  group.tabs = [tab];
  const panel = {
    ...node("panel"),
    state: "closed",
    addEventListener(type, listener) {
      assert.equal(type, "popuphidden");
      listeners.add(listener);
    },
    removeEventListener(type, listener) {
      assert.equal(type, "popuphidden");
      listeners.delete(listener);
    },
    fire(event) {
      for (const listener of [...listeners]) listener(event);
    },
    openPopup() {
      this.state = "showing";
      this.anchorNode = group;
    },
    moveToAnchor(anchor, position, x, y) {
      assert.equal(anchor, host);
      assert.deepEqual([x, y], [0, 0]);
      this.anchorNode = anchor;
      calls.push(position);
    },
    hidePopup() {
      this.state = "closed";
      owner.activeGroup = null;
      this.fire({ target: this });
    },
  };
  const owner = {
    ...node("tabgroup-menu"),
    panel,
    openEditModal(...args) {
      assert.equal(args.length, 1);
      assert.equal(args[0], group);
      calls.push("edit");
      this.activeGroup = group;
      this.createMode = false;
      this.panel.openPopup();
    },
    close() {
      calls.push("close");
      this.panel.hidePopup();
    },
  };
  panel.parentNode = owner;
  const window = {
    document,
    gBrowser: { tabGroupMenu: owner, openTabs: [tab] },
  };
  document.defaultView = window;
  const boundary = createFirefoxBridgeBoundary({
    buildId: "20261223000000",
    contextId: `window-group-${++sequence}`,
    firefoxVersion: "162.0.2",
    window,
    windowKind: kind,
  });
  const actions = createTabGroupActions({
    boundary,
    onError: (error) => errors.push(error),
    onPopupChange: (open) => holds.push(open),
  });
  return {
    actions,
    boundary,
    calls,
    errors,
    frame,
    group,
    holds,
    host,
    owner,
    panel,
    tab,
    window,
    open: () => actions.open(window, tab, group, host),
    dispose() {
      actions.dispose();
      assert.equal(listeners.size, 0);
      assert.equal(boundary.snapshot().subscriptionCount, 0);
      boundary.dispose();
    },
  };
}

test("Firefox owns all editing and the anonymous popup follows its group heading on every edge", () => {
  const f = fixture();
  try {
    assert.equal(f.actions.canEdit(f.window), true);
    assert.equal(f.boundary.snapshot().subscriptionCount, 0);
    assert.deepEqual(f.calls, []);
    for (const [edge, position] of [
      ["left", "end_before"],
      ["top", "after_start"],
      ["right", "start_before"],
      ["bottom", "before_start"],
    ]) {
      f.host.edge = edge;
      f.open();
      assert.deepEqual(f.calls.splice(0), ["edit", position]);
      assert.equal(f.panel.anchorNode, f.host);
      assert.equal(f.boundary.snapshot().subscriptionCount, 1);
      f.panel.fire({ target: f.panel, originalTarget: {} });
      assert.deepEqual(f.holds, [true]);
      f.panel.hidePopup();
      assert.equal(f.boundary.snapshot().subscriptionCount, 0);
      assert.deepEqual(f.holds.splice(0), [true, false]);
    }
    assert.deepEqual(f.errors, []);
  } finally {
    f.dispose();
  }
});

test("an editor can only open on its still-owned tab, group, panel and visible project button", () => {
  const f = fixture();
  const other = fixture("private");
  try {
    assert.throws(
      () => f.actions.open(other.window, other.tab, other.group, other.host),
      { fenneviaCode: "FENNEVIA_FIREFOX_CONTEXT_WINDOW_MISMATCH" },
    );
    assert.throws(
      () => f.actions.open(f.window, f.tab, other.group, f.host),
      isFirefoxBridgeError,
    );
    assert.throws(
      () => f.actions.open(f.window, f.tab, f.group, other.host),
      isFirefoxBridgeError,
    );
    for (const [object, key, value] of [
      [f.tab, "group", {}],
      [f.tab, "isOpen", false],
      [f.window.gBrowser, "openTabs", []],
      [f.group, "tabs", []],
      [f.group, "ownerDocument", other.window.document],
      [f.group, "isConnected", false],
      [f.owner, "panel", other.panel],
      [f.owner, "openEditModal", undefined],
      [f.host, "isConnected", false],
      [f.host, "matches", () => false],
      [f.host, "getBoundingClientRect", () => ({ width: 0, height: 18 })],
      [f.frame, "contains", () => false],
      [f.host, "edge", "unknown"],
    ]) {
      const previous = object[key];
      object[key] = value;
      assert.throws(f.open, isFirefoxBridgeError);
      object[key] = previous;
    }
    f.panel.moveToAnchor = null;
    assert.equal(f.actions.canEdit(f.window), false);
    assert.deepEqual(f.calls, []);
    assert.deepEqual(f.holds, []);
    assert.deepEqual(other.calls, []);
  } finally {
    other.dispose();
    f.dispose();
  }
});

test("a native failure after starting an edit releases the session and allows another edit", () => {
  const f = fixture();
  try {
    const open = f.owner.openEditModal;
    f.owner.openEditModal = function (group) {
      open.call(this, group);
      throw new Error("SENSITIVE_FIXTURE");
    };
    assert.throws(f.open, {
      fenneviaSymbol: "window.gBrowser.tabGroupMenu.openEditModal",
    });
    assert.deepEqual(f.calls, ["edit", "close"]);
    assert.deepEqual(f.holds, []);
    assert.equal(f.boundary.snapshot().subscriptionCount, 0);
    f.owner.openEditModal = open;
    f.open();
    f.panel.hidePopup();
    assert.deepEqual(f.holds, [true, false]);
  } finally {
    f.dispose();
  }
});

test("a rejected or cancelled popup releases the subscription without publishing a hold", () => {
  for (const cancel of ["throw", "hide", "detach", "no-move"]) {
    const f = fixture();
    try {
      if (cancel === "detach") {
        const original = f.owner.openEditModal;
        f.owner.openEditModal = function (group) {
          original.call(this, group);
          f.host.isConnected = false;
        };
      } else {
        f.panel.moveToAnchor = function () {
          if (cancel === "throw") throw new Error("SENSITIVE_FIXTURE");
          if (cancel === "hide") this.hidePopup();
        };
      }
      assert.throws(f.open, (error) => {
        assert.equal(
          error.fenneviaSymbol,
          "window.gBrowser.tabGroupMenu.panel.moveToAnchor",
        );
        assert.doesNotMatch(
          JSON.stringify(toFirefoxBridgeDiagnostic(error)),
          /SENSITIVE_FIXTURE/u,
        );
        return true;
      });
      assert.deepEqual(f.holds, []);
      assert.equal(f.panel.state, "closed");
      assert.equal(f.boundary.snapshot().subscriptionCount, 0);
      assert.deepEqual(
        f.calls,
        cancel === "hide" ? ["edit"] : ["edit", "close"],
      );
    } finally {
      f.dispose();
    }
  }
});

test("disposal closes only our editor once and never takes over a native creation panel", () => {
  const f = fixture("private");
  try {
    f.panel.state = "open";
    f.owner.createMode = true;
    assert.throws(f.open, isFirefoxBridgeError);
    assert.deepEqual(f.calls, []);
    f.panel.state = "closed";
    f.open();
    assert.throws(f.open, isFirefoxBridgeError);
    assert.equal(f.actions.dispose(), true);
    assert.equal(f.actions.dispose(), false);
    assert.equal(f.actions.canEdit(f.window), false);
    assert.throws(f.open, isFirefoxBridgeError);
    assert.deepEqual(f.calls, ["edit", "end_before", "close"]);
    assert.deepEqual(f.holds, [true, false]);
  } finally {
    f.dispose();
  }
  const replaced = fixture();
  try {
    replaced.open();
    replaced.owner.activeGroup = {};
    replaced.actions.dispose();
    assert.deepEqual(replaced.calls, ["edit", "end_before"]);
    assert.deepEqual(replaced.holds, [true, false]);
  } finally {
    replaced.dispose();
  }
});

test("even a failing native close releases the hold and reports only a fixed diagnostic", () => {
  const f = fixture();
  try {
    f.owner.close = () => {
      throw new Error("SENSITIVE_FIXTURE");
    };
    f.open();
    f.actions.dispose();
    assert.deepEqual(f.holds, [true, false]);
    assert.equal(f.errors.length, 1);
    const diagnostic = toFirefoxBridgeDiagnostic(f.errors[0]);
    assert.equal(diagnostic.symbol, "window.gBrowser.tabGroupMenu.close");
    assert.doesNotMatch(JSON.stringify(diagnostic), /SENSITIVE_FIXTURE/u);
  } finally {
    f.dispose();
  }
});
