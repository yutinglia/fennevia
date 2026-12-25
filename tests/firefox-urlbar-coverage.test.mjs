import assert from "node:assert/strict";
import { test } from "bun:test";

import {
  createFirefoxBridgeBoundary,
  isFirefoxBridgeError,
} from "../src/firefox/bridge-boundary.ts";
import { createBrowserUrlbarCoverageStateAdapter } from "../src/app/urlbar-coverage-state.ts";
import { createFirefoxUrlbarCoverageBridge } from "../src/firefox/urlbar-coverage.ts";

const BROWSER_URI = "chrome://browser/content/browser.xhtml";
let nextContextSequence = 0;

function createEventTarget() {
  const listeners = [];
  return {
    addEventListener(type, listener, options) {
      listeners.push({ listener, options, type });
    },
    removeEventListener(type, listener, options) {
      const index = listeners.findIndex(
        (candidate) =>
          candidate.type === type &&
          candidate.listener === listener &&
          candidate.options === options,
      );
      if (index >= 0) {
        listeners.splice(index, 1);
      }
    },
  };
}

function createNativeWindow({ missingElementId } = {}) {
  const elements = new Map();
  const observerRecords = new Set();
  let nativeOpenCount = 0;

  class FakeMutationObserver {
    constructor(callback) {
      this.callback = callback;
      this.observations = [];
      observerRecords.add(this);
    }
    disconnect() {
      this.observations.length = 0;
      observerRecords.delete(this);
    }
    observe(target, options) {
      this.observations.push({ options, target });
    }
  }

  function notify() {
    for (const observer of Array.from(observerRecords)) {
      observer.callback(Object.freeze([Object.freeze({ type: "attributes" })]));
    }
  }

  function createElement(
    id,
    { attributes = {}, children = [], classes = [], hidden = false } = {},
  ) {
    const attributeMap = new Map(
      Object.entries(attributes).map(([name, value]) => [name, String(value)]),
    );
    const classSet = new Set(classes);
    const element = {
      children,
      classList: {
        contains(name) {
          return classSet.has(name);
        },
      },
      getAttribute(name) {
        return attributeMap.get(name) ?? null;
      },
      hasAttribute(name) {
        return attributeMap.has(name);
      },
      hidden,
      id,
      removeAttribute(name) {
        const changed = attributeMap.delete(name);
        if (changed) {
          notify();
        }
      },
      setAttribute(name, value = "") {
        attributeMap.set(name, String(value));
        notify();
      },
      setClass(name, enabled) {
        if (enabled) {
          classSet.add(name);
        } else {
          classSet.delete(name);
        }
        notify();
      },
      setHidden(nextHidden) {
        hidden = Boolean(nextHidden);
        element.hidden = hidden;
        notify();
      },
    };
    if (id) {
      elements.set(id, element);
    }
    return element;
  }

  const documentElement = createElement("document-element");
  const gURLBar = createElement("urlbar", {
    attributes: { pageproxystate: "valid" },
  });
  const permissionBox = createElement("identity-permission-box");
  const sharingElements = {
    location: createElement("geo-sharing-icon"),
    media: createElement("webrtc-sharing-icon"),
    serial: createElement("serial-sharing-icon"),
    xr: createElement("xr-sharing-icon"),
  };
  const blockedElements = [
    createElement("", { attributes: { "data-permission-id": "camera" } }),
    createElement("", { attributes: { "data-permission-id": "popup" } }),
    createElement("", {
      attributes: { "data-permission-id": "future-unknown" },
    }),
  ];
  createElement("blocked-permissions-container", {
    children: blockedElements,
  });

  const pageActions = {
    bookmark: createElement("star-button-box"),
    container: createElement("userContext-icons", { hidden: true }),
    more: createElement("pageActionButton", {
      attributes: { "multiple-children": "" },
      classes: ["urlbar-page-action"],
    }),
    pictureInPicture: createElement("picture-in-picture-button", {
      hidden: true,
    }),
    reader: createElement("reader-mode-button", { hidden: true }),
    recommendation: createElement("contextual-feature-recommendation", {
      hidden: true,
    }),
    splitView: createElement("split-view-button", { hidden: true }),
    taskbarTabs: createElement("taskbar-tabs-button", { hidden: true }),
    translations: createElement("translations-button", { hidden: true }),
    zoom: createElement("urlbar-zoom-button", { hidden: true }),
  };
  const pageActionContainer = createElement("page-action-buttons", {
    children: Object.values(pageActions),
  });

  if (missingElementId) {
    elements.delete(missingElementId);
  }

  const tabContainer = createEventTarget();
  const selectedBrowser = { webNavigation: {} };
  const gBrowser = {
    selectedBrowser,
    tabContainer,
    tabs: [],
  };
  const nativeWindow = {
    document: {
      defaultView: null,
      documentElement,
      documentURI: BROWSER_URI,
      getElementById(id) {
        return elements.get(id) ?? null;
      },
    },
    gBrowser,
    gURLBar,
    MutationObserver: FakeMutationObserver,
    openLocation() {
      nativeOpenCount += 1;
    },
  };
  nativeWindow.document.defaultView = nativeWindow;

  return {
    blockedElements,
    documentElement,
    gURLBar,
    nativeOpenCount: () => nativeOpenCount,
    nativeWindow,
    observerCount: () => observerRecords.size,
    observerTargetCount: () =>
      Array.from(observerRecords).reduce(
        (total, observer) => total + observer.observations.length,
        0,
      ),
    pageActionContainer,
    pageActions,
    permissionBox,
    sharingElements,
    createElement,
    notify,
  };
}

function createController(options = {}) {
  const fixture = createNativeWindow(options);
  options.configure?.(fixture);
  const errors = [];
  let nativeUiRevealCount = 0;
  const boundary = createFirefoxBridgeBoundary({
    buildId: "20260810162159",
    contextId: `window-urlbar-coverage-${++nextContextSequence}`,
    firefoxVersion: options.firefoxVersion ?? "153.0.4",
    window: fixture.nativeWindow,
    windowKind: options.windowKind ?? "normal",
  });
  const controller = createFirefoxUrlbarCoverageBridge({
    boundary,
    onError: (error) => errors.push(error),
    requestNativeUiReveal:
      options.requestNativeUiReveal ??
      (() => {
        nativeUiRevealCount += 1;
        return true;
      }),
    window: fixture.nativeWindow,
  });
  return {
    boundary,
    controller,
    errors,
    fixture,
    nativeUiRevealCount: () => nativeUiRevealCount,
  };
}

test("Urlbar coverage bridge exposes only current fixed Firefox-owned state", () => {
  const { boundary, controller, fixture } = createController();

  assert.deepEqual(controller.urlbarCoverage.snapshot(), {
    quickActions: [],
    items: ["bookmark", "more-page-actions"],
    permissions: {
      available: true,
      blocked: [],
      hasPermissions: false,
      sharing: [],
    },
  });
  assert.equal(controller.snapshot().revision, 1);
  assert.equal(fixture.observerCount(), 1);
  assert.equal(fixture.observerTargetCount(), 4);
  assert.ok(Object.isFrozen(controller.urlbarCoverage.snapshot()));
  assert.ok(Object.isFrozen(controller.urlbarCoverage.snapshot().items));

  const capabilities = controller.assertRequiredCapabilities();
  assert.ok(capabilities.every((capability) => capability.available));
  assert.deepEqual(
    capabilities.map((capability) => capability.name),
    [
      "firefox.urlbar-coverage-native-access",
      "firefox.urlbar-coverage-mutation-observer",
      "firefox.urlbar-coverage-urlbar-state",
      "firefox.urlbar-coverage-window-state",
      "firefox.urlbar-coverage-blocked-permissions-container",
      "firefox.urlbar-coverage-identity-permission-box",
      "firefox.urlbar-coverage-page-action-buttons",
      "firefox.urlbar-coverage-native-ui-handoff",
    ],
  );

  assert.equal(controller.dispose(), true);
  assert.equal(fixture.observerCount(), 0);
  assert.equal(boundary.dispose(), true);
});

function quickActionsFixture(options = {}) {
  const calls = [];
  const commands = {};
  const pair = createController({
    firefoxVersion: "162.0.2",
    ...options,
    configure(fixture) {
      const { nativeWindow: win, createElement, pageActions } = fixture;
      const tab = Object.assign(createElement("selected-tab"), {
        isOpen: true,
        pinned: false,
        splitview: null,
      });
      win.gBrowser.selectedTab = tab;
      win.Services = {
        focus: { activeWindow: win },
        prefs: {
          getBoolPref(key, fallback) {
            assert.equal(key, "browser.tabs.splitView.enabled");
            assert.equal(fallback, false);
            return true;
          },
        },
      };
      Object.defineProperty(win.gBrowser, "currentURI", {
        get() {
          throw new Error("No direct URI read");
        },
      });
      Object.defineProperty(win.gBrowser.selectedBrowser, "contentTitle", {
        get() {
          throw new Error("No direct title read");
        },
      });
      win.BrowserWindowTracker = { getTopWindow: () => win };
      win.BrowserCommands = { addTabSplitView() {} };
      win.PlacesCommandHook = {
        async bookmarkPage() {
          calls.push("bookmark");
        },
        async searchTabs(source) {
          calls.push(["search-tabs", source]);
        },
      };
      createElement("star-button");
      const visibleNode = {
        isConnected: true,
        ownerDocument: win.document,
        getBoundingClientRect: () => ({ width: 16, height: 16 }),
      };
      const anchor = Object.assign(pageActions.bookmark, visibleNode);
      win.getComputedStyle = () => ({
        visibility: "visible",
        display: "block",
      });
      win.BookmarkingUI = {
        status: 0,
        STATUS_UPDATING: -1,
        STATUS_STARRED: 1,
        STATUS_UNSTARRED: 0,
        anchor,
      };
      Object.assign(win.gURLBar, {
        inputField: Object.assign(createElement("urlbar-input"), visibleNode),
        search() {},
        focus() {
          calls.push("focus");
          win.document.activeElement = this.inputField;
        },
      });
      for (const id of [
        "Browser:AddBookmarkAs",
        "Browser:SearchTabs",
        "Browser:CopyTabURL",
        "Browser:AddTabSplitView",
      ]) {
        commands[id] = Object.assign(createElement(id), {
          ownerDocument: win.document,
          isConnected: true,
          localName: "command",
          doCommand() {
            calls.push(this.id);
          },
        });
      }
    },
  });
  return {
    ...pair,
    win: pair.fixture.nativeWindow,
    commands,
    calls,
    bridge: pair.controller.urlbarCoverage,
    dispose() {
      pair.controller.dispose();
      pair.boundary.dispose();
    },
  };
}

test("Firefox owns quick actions, including clean copy and the native split picker", async () => {
  const f = quickActionsFixture();
  try {
    const snapshot = f.bridge.snapshot();
    assert.deepEqual(snapshot.quickActions, [
      "bookmark",
      "search-tabs",
      "copy-clean-link",
      "split-view",
    ]);
    assert.ok(Object.isFrozen(snapshot.quickActions));
    assert.equal(snapshot.bookmarked, false);
    assert.equal(await f.bridge.invokeQuickAction("copy-clean-link"), true);
    assert.equal(f.nativeUiRevealCount(), 0);
    assert.equal(await f.bridge.invokeQuickAction("search-tabs"), true);
    assert.equal(await f.bridge.invokeQuickAction("split-view"), true);
    assert.equal(await f.bridge.invokeQuickAction("bookmark"), true);
    assert.deepEqual(f.calls, [
      "Browser:CopyTabURL",
      ["search-tabs", "shortcut"],
      "Browser:AddTabSplitView",
      "focus",
      "bookmark",
    ]);
    assert.equal(f.nativeUiRevealCount(), 3);
    assert.equal(await f.bridge.invokeQuickAction("Browser:Close"), false);
    assert.equal(f.calls.length, 5);
    assert.deepEqual(f.errors, []);
  } finally {
    f.dispose();
  }
});

test("pending and unknown bookmark state cannot reuse a previous star", async () => {
  const f = quickActionsFixture();
  const adapter = createBrowserUrlbarCoverageStateAdapter(f.bridge);
  try {
    const updates = [];
    adapter.subscribe((state) => updates.push(state.snapshot.bookmarked));
    f.win.BookmarkingUI.status = 1;
    f.fixture.pageActions.bookmark.setAttribute("starred", "true");
    assert.equal(adapter.snapshot().snapshot.bookmarked, true);
    f.win.BookmarkingUI.status = -1;
    f.fixture.notify();
    assert.deepEqual(updates, [true, undefined]);
    assert.equal(await f.bridge.invokeQuickAction("bookmark"), false);
    f.win.BookmarkingUI.status = 42;
    assert.equal(adapter.snapshot().snapshot.bookmarked, undefined);
    f.win.BookmarkingUI.status = 0;
    assert.equal(adapter.snapshot().snapshot.bookmarked, false);
    f.fixture.gURLBar.setAttribute("pageproxystate", "invalid");
    assert.deepEqual(adapter.snapshot().snapshot.quickActions, [
      "search-tabs",
      "split-view",
    ]);
    assert.equal(adapter.snapshot().snapshot.bookmarked, undefined);
    assert.deepEqual(f.calls, []);
  } finally {
    adapter.dispose();
    f.dispose();
  }
});

test("commands revalidate ownership, active window, selected tab and native policy", async () => {
  const f = quickActionsFixture({ windowKind: "private" });
  try {
    const available = f.bridge.snapshot().quickActions;
    assert.equal(available.length, 4);
    f.win.Services.focus.activeWindow = {};
    assert.deepEqual(f.bridge.snapshot().quickActions, []);
    for (const action of available)
      assert.equal(await f.bridge.invokeQuickAction(action), false);
    f.win.Services.focus.activeWindow = f.win;
    f.win.BrowserWindowTracker.getTopWindow = () => ({});
    assert.ok(!f.bridge.snapshot().quickActions.includes("search-tabs"));
    assert.equal(await f.bridge.invokeQuickAction("search-tabs"), false);
    f.commands["Browser:CopyTabURL"].ownerDocument = {};
    f.commands["Browser:AddBookmarkAs"].setAttribute("disabled", "true");
    assert.equal(await f.bridge.invokeQuickAction("copy-clean-link"), false);
    assert.equal(await f.bridge.invokeQuickAction("bookmark"), false);
    const tab = f.win.gBrowser.selectedTab;
    for (const [key, value] of [
      ["pinned", true],
      ["hidden", true],
      ["splitview", {}],
      ["isOpen", false],
    ]) {
      const previous = tab[key];
      tab[key] = value;
      assert.equal(await f.bridge.invokeQuickAction("split-view"), false);
      tab[key] = previous;
    }
    f.win.Services.prefs.getBoolPref = () => false;
    assert.equal(await f.bridge.invokeQuickAction("split-view"), false);
    assert.deepEqual(f.calls, []);
  } finally {
    f.dispose();
  }
});

test("the earlier unstripped Firefox copy command is never offered as clean copy", async () => {
  const f = quickActionsFixture({ firefoxVersion: "161.0" });
  try {
    assert.ok(!f.bridge.snapshot().quickActions.includes("copy-clean-link"));
    assert.equal(await f.bridge.invokeQuickAction("copy-clean-link"), false);
    assert.deepEqual(f.calls, []);
  } finally {
    f.dispose();
  }
});

test("native handoffs refuse a rejected reveal, a lost focus or an invisible bookmark anchor", async () => {
  const rejected = quickActionsFixture({ requestNativeUiReveal: () => false });
  try {
    for (const action of ["bookmark", "search-tabs", "split-view"]) {
      assert.equal(await rejected.bridge.invokeQuickAction(action), false);
    }
    assert.deepEqual(rejected.calls, []);
  } finally {
    rejected.dispose();
  }
  const f = quickActionsFixture();
  try {
    f.win.getComputedStyle = () => ({ visibility: "collapse" });
    assert.equal(await f.bridge.invokeQuickAction("bookmark"), false);
    f.win.getComputedStyle = () => ({ visibility: "visible" });
    f.win.BookmarkingUI.anchor.getBoundingClientRect = () => ({
      width: 0,
      height: 0,
    });
    assert.equal(await f.bridge.invokeQuickAction("bookmark"), false);
    f.win.BookmarkingUI.anchor.getBoundingClientRect = () => ({
      width: 16,
      height: 16,
    });
    f.win.gURLBar.focus = () => {
      f.win.document.activeElement = null;
    };
    assert.equal(await f.bridge.invokeQuickAction("bookmark"), false);
    assert.ok(!f.calls.includes("bookmark"));
  } finally {
    f.dispose();
  }
});

test("bookmark focus rechecks the tab and waits for layout before resolving the Firefox anchor", async () => {
  const f = quickActionsFixture();
  try {
    const input = f.win.gURLBar.inputField;
    const anchor = f.win.BookmarkingUI.anchor;
    let laidOut = false;
    input.getBoundingClientRect = () => {
      laidOut = true;
      return { width: 480, height: 22 };
    };
    Object.defineProperty(f.win.BookmarkingUI, "anchor", {
      get() {
        assert.ok(laidOut);
        return anchor;
      },
    });
    assert.equal(await f.bridge.invokeQuickAction("bookmark"), true);
    const focus = f.win.gURLBar.focus;
    f.win.gURLBar.focus = function () {
      focus.call(this);
      f.win.gBrowser.selectedTab = {};
    };
    assert.equal(await f.bridge.invokeQuickAction("bookmark"), false);
    assert.deepEqual(f.calls, ["focus", "bookmark", "focus"]);
  } finally {
    f.dispose();
  }
});

test("bookmark aborts if native focus invalidates the committed page on the same tab", async () => {
  for (const [name, value] of [
    ["pageproxystate", "invalid"],
    ["usertyping", "true"],
  ]) {
    const f = quickActionsFixture();
    try {
      const focus = f.win.gURLBar.focus;
      f.win.gURLBar.focus = function () {
        focus.call(this);
        this.setAttribute(name, value);
      };
      assert.equal(await f.bridge.invokeQuickAction("bookmark"), false, name);
      assert.deepEqual(f.calls, ["focus"]);
    } finally {
      f.dispose();
    }
  }
});

test("a tab switch during the native handoff never focuses a different page", async () => {
  const f = quickActionsFixture({
    requestNativeUiReveal() {
      f.win.gBrowser.selectedTab = { isOpen: true };
      return true;
    },
  });
  try {
    assert.equal(await f.bridge.invokeQuickAction("bookmark"), false);
    assert.deepEqual(f.calls, []);
  } finally {
    f.dispose();
  }
});

test("bookmark waits for Firefox once, masks rejected calls and discards late completion", async () => {
  const f = quickActionsFixture();
  try {
    f.win.PlacesCommandHook.bookmarkPage = async () => {
      throw new Error("SENSITIVE_FIXTURE");
    };
    await assert.rejects(
      f.bridge.invokeQuickAction("bookmark"),
      (error) =>
        isFirefoxBridgeError(error) &&
        error.fenneviaSymbol === "window.PlacesCommandHook.bookmarkPage" &&
        !error.message.includes("SENSITIVE_FIXTURE") &&
        !JSON.stringify(error).includes("SENSITIVE_FIXTURE"),
    );
    let release;
    f.win.PlacesCommandHook.bookmarkPage = () =>
      new Promise((resolve) => {
        release = resolve;
      });
    const pending = f.bridge.invokeQuickAction("bookmark");
    assert.equal(await f.bridge.invokeQuickAction("bookmark"), false);
    f.controller.dispose();
    release();
    assert.equal(await pending, false);
    await assert.rejects(f.bridge.invokeQuickAction("search-tabs"), {
      fenneviaCode: "FENNEVIA_FIREFOX_URLBAR_COVERAGE_DISPOSED",
    });
  } finally {
    f.dispose();
  }
});

test("Firefox mutations reconcile permission indicators and applicable actions", () => {
  const { boundary, controller, errors, fixture } = createController();
  const events = [];
  const unsubscribe = controller.urlbarCoverage.subscribe((event) =>
    events.push(event),
  );

  fixture.documentElement.setAttribute("remotecontrol", "true");
  fixture.gURLBar.setAttribute("searchmode", "");
  fixture.gURLBar.setAttribute("persistsearchterms", "");
  fixture.permissionBox.setAttribute("hasPermissions", "");
  fixture.sharingElements.media.setAttribute("sharing", "camera");
  fixture.blockedElements[0].setAttribute("showing", "true");
  fixture.blockedElements[2].setAttribute("showing", "true");
  fixture.pageActions.reader.setHidden(false);
  const extensionAction = fixture.createElement("pageAction-urlbar-addon", {
    attributes: { actionid: "private-extension-id" },
    classes: ["urlbar-addon-page-action", "urlbar-page-action"],
  });
  fixture.pageActionContainer.children.push(extensionAction);
  fixture.notify();

  const snapshot = controller.urlbarCoverage.snapshot();
  assert.deepEqual(snapshot.items, [
    "remote-control",
    "search-mode",
    "persisted-search",
    "reader-view",
    "bookmark",
    "extension-actions",
    "more-page-actions",
  ]);
  assert.deepEqual(snapshot.permissions, {
    available: true,
    blocked: ["camera"],
    hasPermissions: true,
    sharing: ["media"],
  });
  assert.ok(events.length >= 1);
  assert.ok(events.every((event) => Object.isFrozen(event)));
  assert.deepEqual(errors, []);

  fixture.gURLBar.removeAttribute("persistsearchterms");
  fixture.gURLBar.setAttribute("pageproxystate", "invalid");
  fixture.sharingElements.media.removeAttribute("sharing");
  assert.deepEqual(controller.urlbarCoverage.snapshot().permissions, {
    available: false,
    blocked: [],
    hasPermissions: false,
    sharing: [],
  });

  assert.equal(unsubscribe(), true);
  assert.equal(unsubscribe(), false);
  controller.dispose();
  boundary.dispose();
});

test("blocked permission transitions remain coherent when Firefox clears the parent first", () => {
  const { boundary, controller, errors, fixture } = createController();
  const adapter = createBrowserUrlbarCoverageStateAdapter(
    controller.urlbarCoverage,
  );

  fixture.permissionBox.setAttribute("hasPermissions", "");
  fixture.blockedElements[0].setAttribute("showing", "true");
  assert.deepEqual(adapter.snapshot().snapshot.permissions, {
    available: true,
    blocked: ["camera"],
    hasPermissions: true,
    sharing: [],
  });

  fixture.permissionBox.removeAttribute("hasPermissions");
  assert.deepEqual(adapter.snapshot().snapshot.permissions, {
    available: true,
    blocked: [],
    hasPermissions: false,
    sharing: [],
  });
  assert.deepEqual(errors, []);

  fixture.blockedElements[0].removeAttribute("showing");
  assert.deepEqual(adapter.snapshot().snapshot.permissions, {
    available: true,
    blocked: [],
    hasPermissions: false,
    sharing: [],
  });

  adapter.dispose();
  controller.dispose();
  boundary.dispose();
});

test("native Urlbar access delegates to Firefox openLocation and remains per-window", () => {
  const normal = createController();
  const privateWindow = createController({ windowKind: "private" });

  normal.fixture.pageActions.translations.setHidden(false);
  privateWindow.fixture.pageActions.pictureInPicture.setHidden(false);
  assert.deepEqual(normal.controller.urlbarCoverage.snapshot().items, [
    "translations",
    "bookmark",
    "more-page-actions",
  ]);
  assert.deepEqual(privateWindow.controller.urlbarCoverage.snapshot().items, [
    "picture-in-picture",
    "bookmark",
    "more-page-actions",
  ]);

  assert.equal(normal.controller.urlbarCoverage.openNativeUrlbar(), true);
  assert.equal(normal.nativeUiRevealCount(), 1);
  assert.equal(normal.fixture.nativeOpenCount(), 1);
  assert.equal(privateWindow.nativeUiRevealCount(), 0);
  assert.equal(privateWindow.fixture.nativeOpenCount(), 0);

  normal.controller.dispose();
  privateWindow.controller.dispose();
  assert.throws(
    () => normal.controller.urlbarCoverage.openNativeUrlbar(),
    (error) =>
      isFirefoxBridgeError(error) &&
      error.fenneviaCode === "FENNEVIA_FIREFOX_URLBAR_COVERAGE_DISPOSED",
  );
  normal.boundary.dispose();
  privateWindow.boundary.dispose();
});

test("native Urlbar access refuses to focus a hidden owner when the reveal handoff rejects", () => {
  const { boundary, controller, fixture } = createController({
    requestNativeUiReveal: () => false,
  });

  assert.throws(
    () => controller.urlbarCoverage.openNativeUrlbar(),
    (error) =>
      isFirefoxBridgeError(error) &&
      error.fenneviaCode ===
        "FENNEVIA_FIREFOX_URLBAR_NATIVE_UI_HANDOFF_REJECTED" &&
      error.fenneviaSymbol === "nativeUi.revealForUrlbar",
  );
  assert.equal(fixture.nativeOpenCount(), 0);

  controller.dispose();
  boundary.dispose();
});

test("missing Urlbar owner capability fails before observers survive", () => {
  const fixture = createNativeWindow({
    missingElementId: "identity-permission-box",
  });
  const boundary = createFirefoxBridgeBoundary({
    buildId: "20260810162159",
    contextId: `window-urlbar-coverage-${++nextContextSequence}`,
    firefoxVersion: "153.0.4",
    window: fixture.nativeWindow,
    windowKind: "normal",
  });

  assert.throws(
    () =>
      createFirefoxUrlbarCoverageBridge({
        boundary,
        onError() {},
        requestNativeUiReveal: () => true,
        window: fixture.nativeWindow,
      }),
    (error) =>
      isFirefoxBridgeError(error) &&
      error.fenneviaCode ===
        "FENNEVIA_FIREFOX_URLBAR_COVERAGE_CAPABILITY_MISSING" &&
      error.fenneviaSymbol === "document.elements[identity-permission-box]",
  );
  assert.equal(fixture.observerCount(), 0);
  boundary.dispose();
});

test("mutation failures report one privacy-safe bridge error and stop updates", () => {
  const { boundary, controller, errors, fixture } = createController();
  fixture.gURLBar.getAttribute = null;
  fixture.notify();

  assert.equal(errors.length, 1);
  assert.equal(
    errors[0].fenneviaCode,
    "FENNEVIA_FIREFOX_URLBAR_COVERAGE_CAPABILITY_MISSING",
  );
  assert.equal(errors[0].fenneviaWindowKind, "normal");
  assert.equal(controller.snapshot().failed, true);
  fixture.notify();
  assert.equal(errors.length, 1);

  controller.dispose();
  boundary.dispose();
});
