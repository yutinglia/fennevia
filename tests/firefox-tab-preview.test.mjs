// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";
import { test } from "bun:test";
import {
  createFirefoxBridgeBoundary,
  toFirefoxBridgeDiagnostic,
} from "../src/firefox/bridge-boundary.ts";
import { createTabPreview } from "../src/firefox/tabs/tab-preview.ts";

let sequence = 0;

function fixture(kind = "normal") {
  const calls = [];
  const errors = [];
  const prefs = new Map([
    ["browser.tabs.hoverPreview.enabled", true],
    ["browser.tabs.hoverPreview.showThumbnails", true],
  ]);
  const document = {
    documentURI: "chrome://browser/content/browser.xhtml",
    getElementById(id) {
      if (id === "tab-preview-panel") return panel;
      if (id === "fennevia-shell-frame-host") return frame;
      return null;
    },
  };
  function node(localName) {
    const listeners = new Map();
    return {
      localName,
      ownerDocument: document,
      isConnected: true,
      addEventListener(type, listener) {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type).add(listener);
      },
      removeEventListener(type, listener) {
        assert.ok(listeners.get(type)?.delete(listener));
      },
      fire(type, target = this) {
        for (const listener of [...(listeners.get(type) ?? [])]) {
          listener({
            target,
            type,
            get detail() {
              throw new Error("No preview data access");
            },
          });
        }
      },
      listenerCount: () =>
        [...listeners.values()].reduce((n, set) => n + set.size, 0),
    };
  }
  const tabs = [0, 1].map(() => ({
    ...node("tab"),
    isOpen: true,
    visible: true,
    get linkedBrowser() {
      throw new Error("No page access");
    },
    get label() {
      throw new Error("No title access");
    },
  }));
  const frame = {
    namespaceURI: "http://www.w3.org/1999/xhtml",
    contains: (host) => hosts.includes(host),
  };
  const hosts = tabs.map(() => ({
    ...node("button"),
    namespaceURI: frame.namespaceURI,
    edge: "left",
    matches: (selector) => selector === 'button[data-fennevia-tab][role="tab"]',
    getBoundingClientRect: () => ({ width: 110, height: 20 }),
    closest(selector) {
      assert.equal(selector, "[data-fennevia-surface-root]");
      return {
        getAttribute: (key) =>
          key === "data-fennevia-edge" ? this.edge : null,
      };
    },
  }));
  // Firefox 162 tab-hover-preview.mjs waits for popupshown before hiding
  // an opening panel, unless another tab reactivated the same preview.
  let closeOnShown = false;
  const panel = {
    ...node("panel"),
    state: "closed",
    anchorNode: null,
    querySelector() {
      throw new Error("No image access");
    },
    moveToAnchor(anchor, position, x, y) {
      assert.deepEqual([x, y], [0, 0]);
      this.anchorNode = anchor;
      calls.push(["move", hosts.indexOf(anchor), position]);
    },
    begin(tab) {
      this.state = "showing";
      this.anchorNode = tab;
      this.fire("popupshowing");
    },
    update(tab) {
      this.anchorNode = tab;
      this.fire("TabPreviewUpdated");
    },
    finish() {
      this.state = "open";
      this.fire("popupshown");
      if (closeOnShown) this.hide();
    },
    show(tab) {
      this.begin(tab);
      this.update(tab);
      this.finish();
    },
    hide() {
      this.state = "closed";
      this.anchorNode = null;
      this.fire("popuphidden");
    },
  };
  const owner = {
    shouldActivate: () => true,
    activate(tab) {
      calls.push(["activate", tabs.indexOf(tab)]);
      closeOnShown = false;
      // The native move precedes a potentially asynchronous preview update.
      if (panel.state === "showing") panel.anchorNode = tab;
    },
    tabPanel: {
      panelElement: panel,
      deactivate(tab, options) {
        assert.equal(tab, null);
        assert.deepEqual(options, { force: true });
        calls.push(["deactivate"]);
        if (panel.state === "showing") closeOnShown = true;
        else panel.hide();
      },
    },
    forceReset() {
      throw new Error("Cannot destroy the shared Firefox owner");
    },
  };
  const container = {
    ...node("tabs"),
    previewPanel: null,
    ensureTabPreviewPanelLoaded() {
      calls.push(["ensure"]);
      this.previewPanel = owner;
    },
  };
  const window = {
    document,
    gBrowser: { tabContainer: container, openTabs: tabs },
    Services: {
      prefs: { getBoolPref: (key, fallback) => prefs.get(key) ?? fallback },
    },
  };
  document.defaultView = window;
  const boundary = createFirefoxBridgeBoundary({
    window,
    windowKind: kind,
    contextId: `window-tab-preview-${++sequence}`,
    buildId: "20261218144139",
    firefoxVersion: "162.0.2",
  });
  const preview = createTabPreview({
    boundary,
    onError: (error) => errors.push(toFirefoxBridgeDiagnostic(error)),
  });
  function assertReleased() {
    assert.equal(panel.listenerCount(), 0);
    for (const tab of tabs) assert.equal(tab.listenerCount(), 0);
    assert.equal(boundary.snapshot().subscriptionCount, 0);
  }
  return {
    window,
    calls,
    errors,
    tabs,
    hosts,
    frame,
    prefs,
    panel,
    owner,
    container,
    preview,
    start: (index = 0) => preview.start(window, tabs[index], hosts[index]),
    assertReleased,
    dispose() {
      preview.dispose();
      assertReleased();
      boundary.dispose();
    },
  };
}

test("Firefox owns the delay and contents while the current preview follows each native update", () => {
  const f = fixture();
  try {
    assert.deepEqual(f.calls, []);
    assert.equal(f.start(), true);
    assert.equal(f.start(), true);
    f.panel.fire("TabPreviewUpdated");
    assert.deepEqual(f.calls, [["ensure"], ["activate", 0]]);
    f.panel.show(f.tabs[0]);
    assert.equal(f.panel.anchorNode, f.hosts[0]);
    f.panel.update(f.tabs[0]);
    assert.equal(f.panel.anchorNode, f.hosts[0]);
    assert.deepEqual(f.calls.slice(-2), [
      ["move", 0, "end_before"],
      ["move", 0, "end_before"],
    ]);
    f.panel.fire("popuphidden", {});
    assert.ok(f.panel.listenerCount() > 0);
    f.panel.hide();
    f.assertReleased();
    f.window.document.activeElement = f.hosts[1];
    f.hosts[1].edge = "bottom";
    assert.equal(f.start(1), true);
    // The native anchor may not exist yet at popupshowing.
    f.panel.begin(null);
    f.panel.anchorNode = f.tabs[1];
    f.panel.finish();
    assert.deepEqual(f.calls.slice(-2), [
      ["activate", 1],
      ["move", 1, "before_start"],
    ]);
    f.preview.stop(f.hosts[0]);
    assert.equal(f.panel.state, "open");
    f.preview.stop(f.hosts[1]);
    assert.equal(f.panel.state, "closed");
    f.assertReleased();
    assert.deepEqual(f.errors, []);
  } finally {
    f.dispose();
  }
});

test("an opening preview stays on the button through late updates until Firefox finishes hiding it", () => {
  const f = fixture();
  try {
    assert.equal(f.start(), true);
    f.panel.begin(f.tabs[0]);
    assert.equal(f.panel.anchorNode, f.hosts[0]);
    f.preview.stop();
    f.preview.stop();
    assert.equal(f.panel.state, "showing");
    f.panel.update(f.tabs[0]);
    assert.equal(f.panel.anchorNode, f.hosts[0]);
    f.panel.finish();
    assert.equal(f.panel.state, "closed");
    assert.equal(f.calls.filter(([name]) => name === "deactivate").length, 1);
    f.assertReleased();
    assert.deepEqual(f.errors, []);
  } finally {
    f.dispose();
  }
});

test("a rapid handoff anchors the next button before its delayed update and cancels the old hide", () => {
  const f = fixture();
  try {
    assert.equal(f.start(), true);
    f.panel.begin(f.tabs[0]);
    f.preview.stop(f.hosts[0]);
    assert.equal(f.start(1), true);
    assert.equal(f.tabs[0].listenerCount(), 0);
    assert.equal(f.panel.anchorNode, f.hosts[1]);
    f.preview.stop(f.hosts[0]);
    f.panel.update(f.tabs[1]);
    assert.equal(f.panel.anchorNode, f.hosts[1]);
    f.panel.finish();
    assert.equal(f.panel.state, "open");
    f.preview.stop(f.hosts[1]);
    assert.equal(f.panel.state, "closed");
    f.assertReleased();
    assert.deepEqual(f.errors, []);
  } finally {
    f.dispose();
  }
});

test("disposal or a new native owner ends a pending handoff without adopting another preview", () => {
  for (const reason of ["dispose", "replace"]) {
    const f = fixture();
    try {
      assert.equal(f.start(), true);
      f.panel.begin(f.tabs[0]);
      f.preview.stop();
      const count = f.calls.length;
      if (reason === "dispose") f.preview.dispose();
      else f.container.previewPanel = { ...f.owner };
      assert.equal(f.start(1), false);
      f.assertReleased();
      f.panel.update(f.tabs[0]);
      f.panel.finish();
      assert.equal(f.calls.length, count);
      assert.deepEqual(f.errors, []);
    } finally {
      f.dispose();
    }
  }
});

test("private, disabled and ineligible requests do not initialize Firefox's lazy preview owner", () => {
  const f = fixture();
  const other = fixture("private");
  try {
    assert.equal(other.start(), false);
    assert.deepEqual(other.calls, []);
    for (const [key, value] of [
      ["browser.tabs.hoverPreview.enabled", false],
      ["browser.tabs.hoverPreview.showThumbnails", false],
      ["ui.popup.disable_autohide", true],
    ]) {
      const previous = f.prefs.get(key);
      f.prefs.set(key, value);
      assert.equal(f.start(), false);
      f.prefs.set(key, previous);
    }
    for (const [record, key, value] of [
      [f.tabs[0], "isOpen", false],
      [f.tabs[0], "visible", false],
      [f.tabs[0], "ownerDocument", other.window.document],
      [f.window.gBrowser, "openTabs", []],
      [f.hosts[0], "isConnected", false],
      [f.hosts[0], "matches", () => false],
      [f.frame, "contains", () => false],
      [f.panel, "state", "showing"],
      [f.panel, "state", "open"],
      [f.panel, "ownerDocument", other.window.document],
      [f.container, "ownerDocument", other.window.document],
      [f.container, "ensureTabPreviewPanelLoaded", undefined],
    ]) {
      const previous = record[key];
      record[key] = value;
      assert.equal(f.start(), false);
      record[key] = previous;
    }
    assert.throws(
      () => f.preview.start(other.window, other.tabs[0], other.hosts[0]),
      { fenneviaCode: "FENNEVIA_FIREFOX_CONTEXT_WINDOW_MISMATCH" },
    );
    assert.deepEqual(f.calls, []);
    assert.deepEqual(f.errors, []);
  } finally {
    f.dispose();
    other.dispose();
  }
});

test("native policy and panel ownership are checked before sending any tab to Firefox", () => {
  const f = fixture();
  try {
    f.owner.shouldActivate = () => false;
    assert.equal(f.start(), false);
    f.owner.shouldActivate = () => true;
    f.owner.tabPanel.panelElement = {};
    assert.equal(f.start(), false);
    assert.deepEqual(f.calls, [["ensure"]]);
    f.assertReleased();
  } finally {
    f.dispose();
  }
});

test("leaving before the delay, switching tabs, closing the tab and disposal cancel only our tab preview", () => {
  const f = fixture();
  try {
    assert.equal(f.start(), true);
    f.preview.stop();
    f.assertReleased();
    assert.equal(f.start(), true);
    assert.equal(f.start(1), true);
    f.preview.stop(f.hosts[0]);
    f.panel.show(f.tabs[1]);
    assert.equal(f.panel.anchorNode, f.hosts[1]);
    f.tabs[1].fire("TabClose");
    f.assertReleased();
    assert.equal(f.start(), true);
    assert.equal(f.preview.dispose(), true);
    assert.equal(f.preview.dispose(), false);
    assert.equal(f.start(), false);
    assert.equal(f.container.previewPanel, f.owner);
    assert.equal(f.calls.filter(([name]) => name === "deactivate").length, 4);
    assert.deepEqual(f.errors, []);
  } finally {
    f.dispose();
  }
});

test("a detached host or a revoked preference cancels the preview, an unrelated native anchor is left alone", () => {
  const f = fixture();
  try {
    assert.equal(f.start(), true);
    f.hosts[0].isConnected = false;
    f.panel.show(f.tabs[0]);
    assert.equal(f.panel.state, "closed");
    f.assertReleased();
    assert.equal(f.start(1), true);
    f.prefs.set("browser.tabs.hoverPreview.enabled", false);
    f.panel.show(f.tabs[1]);
    assert.equal(f.panel.state, "closed");
    f.assertReleased();
    f.prefs.set("browser.tabs.hoverPreview.enabled", true);
    assert.equal(f.start(1), true);
    f.panel.show(f.tabs[0]);
    f.preview.stop();
    assert.equal(f.panel.state, "open");
    assert.equal(f.panel.anchorNode, f.tabs[0]);
    f.assertReleased();
  } finally {
    f.dispose();
  }
});

test("partial listener setup and native failures release all project references with fixed diagnostics", () => {
  for (const phase of ["subscribe", "activate", "move", "deactivate"]) {
    const f = fixture();
    const fail = () => {
      throw new Error("SENSITIVE_FIXTURE");
    };
    try {
      if (phase === "subscribe") f.tabs[0].addEventListener = fail;
      if (phase === "activate") f.owner.activate = fail;
      if (phase === "move") f.panel.moveToAnchor = fail;
      if (phase === "deactivate") f.owner.tabPanel.deactivate = fail;
      assert.equal(f.start(), phase === "move" || phase === "deactivate");
      if (phase === "move") f.panel.show(f.tabs[0]);
      if (phase === "deactivate") f.preview.stop();
      f.assertReleased();
      assert.equal(f.errors.length, 1);
      assert.equal(f.errors[0].code, "FENNEVIA_FIREFOX_TAB_PREVIEW_FAILED");
      assert.doesNotMatch(JSON.stringify(f.errors), /SENSITIVE_FIXTURE/u);
    } finally {
      f.dispose();
    }
  }
});
