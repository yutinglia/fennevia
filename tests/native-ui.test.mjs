import assert from "node:assert/strict";
import { test } from "bun:test";
import {
  clearTimeout as clearNodeTimeout,
  setTimeout as setNodeTimeout,
} from "node:timers";
import { setTimeout as delay } from "node:timers/promises";

import {
  createNativeUiController,
  nativeUiAttributes,
  nativeUiChromeBackgroundProperty,
  nativeUiHideDelayMs,
  nativeUiPopupAnchorId,
  nativeUiStyleId,
} from "../profile/chrome/fennevia/content/runtime/NativeUi.sys.mjs";

const XHTML_NAMESPACE = "http://www.w3.org/1999/xhtml";
const XUL_NAMESPACE =
  "http://www.mozilla.org/keymaster/gatekeeper/there.is.only.xul";

class FakeElement {
  constructor(ownerDocument, namespaceURI, localName) {
    this.ownerDocument = ownerDocument;
    this.namespaceURI = namespaceURI;
    this.localName = localName;
    this.parentElement = null;
    this.anchorNode = null;
    this.triggerNode = null;
    this._attributes = new Map();
    this._children = [];
    this._listeners = new Map();
    this._textContent = "";
    this.moveToAnchorCalls = [];
    this.style = {
      _properties: new Map(),
      setProperty(name, value) {
        this._properties.set(name, String(value));
      },
      removeProperty(name) {
        const previous = this._properties.get(name) ?? "";
        this._properties.delete(name);
        return previous;
      },
      getPropertyValue(name) {
        return this._properties.get(name) ?? "";
      },
    };
    if (localName === "style") {
      this.sheet = { cssRules: [] };
    }
  }

  get children() {
    return this._children.slice();
  }

  get id() {
    return this.getAttribute("id") ?? "";
  }

  set id(value) {
    this.setAttribute("id", value);
  }

  get className() {
    return this.getAttribute("class") ?? "";
  }

  set className(value) {
    this.setAttribute("class", value);
  }

  get classList() {
    return {
      contains: (className) => this.className.split(/\s+/u).includes(className),
    };
  }

  get hidden() {
    return this.hasAttribute("hidden");
  }

  get isConnected() {
    return (
      this === this.ownerDocument.documentElement ||
      this.parentElement?.isConnected === true
    );
  }

  get textContent() {
    return (
      this._textContent +
      this._children.map((child) => child.textContent).join("")
    );
  }

  set textContent(value) {
    this._children = [];
    this._textContent = String(value);
    if (this.sheet) {
      let depth = 0;
      let ruleCount = 0;
      for (const character of this._textContent) {
        if (character === "{") {
          if (depth === 0) {
            ruleCount += 1;
          }
          depth += 1;
        } else if (character === "}") {
          depth -= 1;
        }
      }
      this.sheet.cssRules = Array.from({ length: ruleCount }, () =>
        Object.freeze({}),
      );
    }
    this.ownerDocument.notify(this, "characterData");
  }

  addEventListener(type, listener) {
    const listeners = this._listeners.get(type) ?? new Set();
    listeners.add(listener);
    this._listeners.set(type, listeners);
  }

  removeEventListener(type, listener) {
    this._listeners.get(type)?.delete(listener);
  }

  dispatch(type, init = {}) {
    const event = {
      type,
      target: this,
      originalTarget: this,
      relatedTarget: null,
      ...init,
    };
    for (const listener of [...(this._listeners.get(type) ?? [])]) {
      listener(event);
    }
  }

  append(...children) {
    for (const child of children) {
      this.insertBefore(child, null);
    }
  }

  insertBefore(child, reference) {
    child.remove();
    const index =
      reference === null
        ? this._children.length
        : this._children.indexOf(reference);
    if (index < 0) {
      throw new Error("reference is not a child");
    }
    this._children.splice(index, 0, child);
    child.parentElement = this;
    this.ownerDocument.notify(this, "childList");
    return child;
  }

  remove() {
    if (!this.parentElement) {
      return;
    }
    const parent = this.parentElement;
    const index = parent._children.indexOf(this);
    parent._children.splice(index, 1);
    this.parentElement = null;
    this.ownerDocument.notify(parent, "childList");
  }

  contains(candidate) {
    for (let current = candidate; current; current = current.parentElement) {
      if (current === this) {
        return true;
      }
    }
    return false;
  }

  setAttribute(name, value) {
    this._attributes.set(name, String(value));
    this.ownerDocument.notify(this, "attributes", name);
  }

  getAttribute(name) {
    return this._attributes.has(name) ? this._attributes.get(name) : null;
  }

  hasAttribute(name) {
    return this._attributes.has(name);
  }

  removeAttribute(name) {
    if (this._attributes.delete(name)) {
      this.ownerDocument.notify(this, "attributes", name);
    }
  }

  toggleAttribute(name, force) {
    const enabled =
      force === undefined ? !this.hasAttribute(name) : Boolean(force);
    if (enabled) {
      this.setAttribute(name, "");
    } else {
      this.removeAttribute(name);
    }
    return enabled;
  }

  moveToAnchor(anchor, position, x = 0, y = 0) {
    this.anchorNode = anchor;
    this.moveToAnchorCalls.push([anchor, position, x, y]);
  }
}

class FakeMutationObserver {
  constructor(callback) {
    this.callback = callback;
    this.registrations = [];
  }

  observe(target, options) {
    const registration = { observer: this, options, target };
    this.registrations.push(registration);
    target.ownerDocument.observers.add(registration);
  }

  disconnect() {
    for (const registration of this.registrations) {
      registration.target.ownerDocument.observers.delete(registration);
    }
    this.registrations.length = 0;
  }
}

class FakeDocument {
  constructor() {
    this.documentURI = "chrome://browser/content/browser.xhtml";
    this.observers = new Set();
    this._listeners = new Map();
    this.activeElement = null;
    this.commandDispatcher = { focusedElement: null };
    this.popupNode = null;
    this.documentElement = this.createElementNS(XHTML_NAMESPACE, "html");
    this.documentElement.id = "main-window";
    this.body = this.createElementNS(XHTML_NAMESPACE, "body");
    this.documentElement.append(this.body);
  }

  createElementNS(namespaceURI, localName) {
    return new FakeElement(this, namespaceURI, localName);
  }

  getElementById(id) {
    const visit = (element) => {
      if (element.id === id) {
        return element;
      }
      for (const child of element.children) {
        const match = visit(child);
        if (match) {
          return match;
        }
      }
      return null;
    };
    return visit(this.documentElement);
  }

  addEventListener(type, listener) {
    const listeners = this._listeners.get(type) ?? new Set();
    listeners.add(listener);
    this._listeners.set(type, listeners);
  }

  removeEventListener(type, listener) {
    this._listeners.get(type)?.delete(listener);
  }

  dispatch(type, target, init = {}) {
    const event = {
      type,
      target,
      originalTarget: target,
      relatedTarget: null,
      ...init,
    };
    for (const listener of [...(this._listeners.get(type) ?? [])]) {
      listener(event);
    }
  }

  listenerCount() {
    return [...this._listeners.values()].reduce(
      (count, listeners) => count + listeners.size,
      0,
    );
  }

  notify(target, type, attributeName) {
    for (const registration of [...this.observers]) {
      const { options } = registration;
      if (!options[type]) {
        continue;
      }
      if (
        type === "attributes" &&
        options.attributeFilter &&
        !options.attributeFilter.includes(attributeName)
      ) {
        continue;
      }
      const inScope =
        registration.target === target ||
        (options.subtree && registration.target.contains(target));
      if (inScope) {
        registration.observer.callback([{ attributeName, target, type }]);
      }
    }
  }
}

function append(document, parent, namespaceURI, localName, id, className) {
  const element = document.createElementNS(namespaceURI, localName);
  if (id) {
    element.id = id;
  }
  if (className) {
    element.className = className;
  }
  parent.append(element);
  return element;
}

function appendTitlebarControls(document, parent) {
  const container = append(
    document,
    parent,
    XUL_NAMESPACE,
    "hbox",
    null,
    "titlebar-buttonbox-container",
  );
  const box = append(
    document,
    container,
    XUL_NAMESPACE,
    "hbox",
    null,
    "titlebar-buttonbox",
  );
  for (const className of [
    "titlebar-min",
    "titlebar-max",
    "titlebar-restore",
    "titlebar-close",
  ]) {
    append(
      document,
      box,
      XUL_NAMESPACE,
      "toolbarbutton",
      null,
      `titlebar-button ${className}`,
    );
  }
}

function createFixture() {
  const document = new FakeDocument();
  const toolbox = append(
    document,
    document.body,
    XUL_NAMESPACE,
    "toolbox",
    "navigator-toolbox",
  );
  const menuBar = append(
    document,
    toolbox,
    XUL_NAMESPACE,
    "toolbar",
    "toolbar-menubar",
  );
  appendTitlebarControls(document, menuBar);
  const tabsToolbar = append(
    document,
    toolbox,
    XUL_NAMESPACE,
    "toolbar",
    "TabsToolbar",
  );
  append(document, tabsToolbar, XUL_NAMESPACE, "hbox", null, "toolbar-items");
  appendTitlebarControls(document, tabsToolbar);
  const navBar = append(document, toolbox, XUL_NAMESPACE, "toolbar", "nav-bar");
  append(document, navBar, XHTML_NAMESPACE, "img", "taskbar-tabs-favicon");
  append(document, navBar, XUL_NAMESPACE, "toolbartabstop");
  const navTarget = append(
    document,
    navBar,
    XUL_NAMESPACE,
    "hbox",
    "nav-bar-customization-target",
  );
  append(
    document,
    navBar,
    XUL_NAMESPACE,
    "toolbarbutton",
    "document-pip-return-to-opener-button",
  );
  append(
    document,
    navBar,
    XUL_NAMESPACE,
    "toolbarbutton",
    "taskbar-tabs-audio",
  );
  append(
    document,
    navBar,
    XUL_NAMESPACE,
    "toolbaritem",
    "smartwindow-ask-button",
  );
  append(
    document,
    navBar,
    XUL_NAMESPACE,
    "toolbarbutton",
    "nav-bar-overflow-button",
  );
  append(document, navBar, XUL_NAMESPACE, "toolbaritem", "PanelUI-button");
  appendTitlebarControls(document, navBar);
  append(document, toolbox, XUL_NAMESPACE, "toolbar", "PersonalToolbar");
  append(document, toolbox, XUL_NAMESPACE, "toolbar", "notifications-toolbar");

  const browser = append(
    document,
    document.body,
    XUL_NAMESPACE,
    "hbox",
    "browser",
  );
  const sidebarContainer = append(
    document,
    browser,
    XUL_NAMESPACE,
    "box",
    "sidebar-container",
  );
  sidebarContainer.setAttribute("hidden", "true");
  const sidebarMain = append(
    document,
    sidebarContainer,
    XHTML_NAMESPACE,
    "sidebar-main",
  );
  append(
    document,
    browser,
    XUL_NAMESPACE,
    "splitter",
    "sidebar-launcher-splitter",
  );
  const sidebarBox = append(
    document,
    browser,
    XUL_NAMESPACE,
    "vbox",
    "sidebar-box",
  );
  sidebarBox.setAttribute("hidden", "true");
  append(document, browser, XUL_NAMESPACE, "splitter", "sidebar-splitter");
  append(document, browser, XUL_NAMESPACE, "tabbox", "tabbrowser-tabbox");
  const frame = append(
    document,
    browser,
    XHTML_NAMESPACE,
    "div",
    "fennevia-shell-frame-host",
  );
  const edgeHost = append(
    document,
    frame,
    XHTML_NAMESPACE,
    "section",
    "fennevia-shell-top-host",
  );
  edgeHost.setAttribute("data-fennevia-edge-host", "top");

  const windowListeners = new Map();
  const animationFrames = new Map();
  const pendingTimers = new Set();
  let animationSequence = 0;
  const window = {
    document,
    MutationObserver: FakeMutationObserver,
    queueMicrotask,
    toolbar: { visible: true },
    gURLBar: {
      focused: false,
      hasAttribute: () => false,
    },
    setTimeout(callback, delayMilliseconds) {
      let id;
      id = setNodeTimeout(() => {
        pendingTimers.delete(id);
        callback();
      }, delayMilliseconds);
      pendingTimers.add(id);
      return id;
    },
    clearTimeout(id) {
      pendingTimers.delete(id);
      clearNodeTimeout(id);
    },
    requestAnimationFrame(callback) {
      const id = ++animationSequence;
      animationFrames.set(id, callback);
      return id;
    },
    cancelAnimationFrame(id) {
      animationFrames.delete(id);
    },
    addEventListener(type, listener) {
      const listeners = windowListeners.get(type) ?? new Set();
      listeners.add(listener);
      windowListeners.set(type, listeners);
    },
    removeEventListener(type, listener) {
      windowListeners.get(type)?.delete(listener);
    },
    dispatch(type, init = {}) {
      const event = { type, target: window, ...init };
      for (const listener of [...(windowListeners.get(type) ?? [])]) {
        listener(event);
      }
    },
    flushAnimationFrames() {
      const pending = [...animationFrames.values()];
      animationFrames.clear();
      for (const callback of pending) {
        callback();
      }
    },
    pendingAnimationFrameCount() {
      return animationFrames.size;
    },
    pendingTimerCount() {
      return pendingTimers.size;
    },
    listenerCount() {
      return [...windowListeners.values()].reduce(
        (count, listeners) => count + listeners.size,
        0,
      );
    },
  };
  document.defaultView = window;

  return {
    browser,
    document,
    frame,
    navBar,
    navTarget,
    sidebarBox,
    sidebarContainer,
    sidebarMain,
    toolbox,
    window,
  };
}

const waitForNativeHide = () => delay(nativeUiHideDelayMs + 30);

test("native UI activation reserves an edge gutter and hides native toolbox content without hover reveal", () => {
  const fixture = createFixture();
  const errors = [];
  fixture.window.gURLBar.focused = true;
  const controller = createNativeUiController({
    window: fixture.window,
    frame: fixture.frame,
    onError: (error) => errors.push(error),
  });

  const style = fixture.document.getElementById(nativeUiStyleId);
  const popupProxyAnchor = fixture.document.getElementById(
    nativeUiPopupAnchorId,
  );
  assert.equal(style.parentElement, fixture.frame);
  assert.equal(popupProxyAnchor.parentElement, fixture.frame);
  assert.equal(popupProxyAnchor.getAttribute("aria-hidden"), "true");
  assert.equal(
    popupProxyAnchor.hasAttribute("data-fennevia-native-popup-anchor"),
    true,
  );
  assert.match(popupProxyAnchor.getAttribute("style"), /pointer-events: none/u);
  assert.equal(style.sheet.cssRules.length, 10);
  assert.match(style.textContent, /#browser > #tabbrowser-tabbox/u);
  assert.match(
    style.textContent,
    /:is\(#toolbar-menubar, #TabsToolbar, #nav-bar\)\s+>\s+\.titlebar-buttonbox-container/u,
  );
  assert.match(style.textContent, /padding: 7px !important/u);
  assert.match(style.textContent, /--fennevia-chrome-background/u);
  assert.match(
    style.textContent,
    /border-radius: var\(--chrome-block-radius, 4px\) !important/u,
  );
  assert.match(style.textContent, /height: 0 !important/u);
  assert.match(style.textContent, /overflow: hidden !important/u);
  assert.match(style.textContent, /:is\(#urlbar, #urlbar-container\)/u);
  assert.match(style.textContent, /\.titlebar-buttonbox-container/u);
  assert.doesNotMatch(style.textContent, /data-fennevia-top-visible/u);
  assert.match(style.textContent, /z-index: 6 !important/u);
  assert.doesNotMatch(style.textContent, /#notifications-toolbar/u);
  assert.match(style.textContent, /#statuspanel-label/u);
  assert.match(style.textContent, /max-width: min\(42vw, 520px\) !important/u);
  assert.match(style.textContent, /text-overflow: ellipsis !important/u);
  assert.match(style.textContent, /@media \(forced-colors: active\)/u);
  assert.match(style.textContent, /data-fennevia-compact-window/u);
  assert.match(style.textContent, /min-width: 0 !important/u);
  assert.ok(
    controller
      .assertRequiredCapabilities()
      .every((capability) => capability.available),
  );
  assert.deepEqual(errors, []);

  fixture.document.documentElement.setAttribute("data-fennevia-active", "");
  assert.equal(controller.snapshot().revealed, false);
  fixture.toolbox.dispatch("pointerenter");
  assert.equal(controller.snapshot().revealed, false);
  fixture.window.dispatch("keydown", { key: "Escape" });
  assert.equal(fixture.window.pendingTimerCount(), 0);
  assert.equal(controller.revealForUrlbar(), true);
  assert.equal(controller.revealForToolbar(), true);
  assert.equal(fixture.window.pendingAnimationFrameCount(), 1);

  assert.equal(controller.dispose(), true);
  assert.equal(controller.dispose(), false);
  assert.equal(fixture.document.getElementById(nativeUiStyleId), null);
  assert.equal(fixture.document.getElementById(nativeUiPopupAnchorId), null);
  assert.equal(fixture.document.observers.size, 0);
  assert.equal(fixture.document.listenerCount(), 0);
  assert.equal(fixture.window.listenerCount(), 0);
  assert.equal(fixture.window.pendingAnimationFrameCount(), 0);
  assert.equal(fixture.window.pendingTimerCount(), 0);
});

test("native UI applies a bounded chrome background token on the window root", () => {
  const fixture = createFixture();
  const errors = [];
  const controller = createNativeUiController({
    window: fixture.window,
    frame: fixture.frame,
    onError: (error) => errors.push(error),
  });
  const root = fixture.document.documentElement;

  assert.equal(controller.setChromeBackground("#141A23"), true);
  assert.equal(
    root.style.getPropertyValue(nativeUiChromeBackgroundProperty),
    "#141a23",
  );
  assert.equal(controller.setChromeBackground("not-a-color"), true);
  assert.equal(
    root.style.getPropertyValue(nativeUiChromeBackgroundProperty),
    "",
  );
  assert.equal(controller.setChromeBackground("#3b82f6"), true);
  assert.equal(
    root.style.getPropertyValue(nativeUiChromeBackgroundProperty),
    "#3b82f6",
  );
  assert.equal(controller.setChromeBackground(""), true);
  assert.equal(
    root.style.getPropertyValue(nativeUiChromeBackgroundProperty),
    "",
  );

  assert.equal(controller.setChromeBackground("#111827"), true);
  assert.equal(controller.dispose(), true);
  assert.equal(
    root.style.getPropertyValue(nativeUiChromeBackgroundProperty),
    "",
  );
  assert.equal(controller.setChromeBackground("#ffffff"), false);
  assert.deepEqual(errors, []);
});

test("native UI toggles the compact-window chrome floor while active", () => {
  const fixture = createFixture();
  const errors = [];
  const controller = createNativeUiController({
    window: fixture.window,
    frame: fixture.frame,
    onError: (error) => errors.push(error),
  });
  const root = fixture.document.documentElement;

  assert.equal(controller.setCompactWindow(true), true);
  assert.equal(root.hasAttribute("data-fennevia-compact-window"), true);
  assert.equal(controller.setCompactWindow(false), true);
  assert.equal(root.hasAttribute("data-fennevia-compact-window"), false);
  assert.equal(controller.setCompactWindow(true), true);
  assert.equal(controller.dispose(), true);
  assert.equal(root.hasAttribute("data-fennevia-compact-window"), false);
  assert.equal(controller.setCompactWindow(true), false);
  assert.deepEqual(errors, []);
});

test("activation blurs leftover Urlbar focus so native chrome can rest", () => {
  const fixture = createFixture();
  let contentFocusCount = 0;
  fixture.window.gURLBar.focused = true;
  fixture.window.gURLBar.blur = () => {
    fixture.window.gURLBar.focused = false;
  };
  fixture.window.gBrowser = {
    selectedBrowser: {
      focus() {
        contentFocusCount += 1;
        fixture.window.gURLBar.focused = false;
        fixture.document.activeElement = fixture.browser;
      },
    },
  };
  const controller = createNativeUiController({
    window: fixture.window,
    frame: fixture.frame,
    onError: assert.fail,
  });

  fixture.document.documentElement.setAttribute("data-fennevia-active", "");
  assert.equal(contentFocusCount, 1);
  assert.equal(controller.snapshot().revealed, false);

  const urlbarInput = append(
    fixture.document,
    fixture.navTarget,
    XHTML_NAMESPACE,
    "input",
    "urlbar-input",
  );
  fixture.document.activeElement = urlbarInput;
  fixture.window.gURLBar.focused = true;
  fixture.document.dispatch("focusin", urlbarInput);
  assert.equal(contentFocusCount, 2);
  assert.equal(controller.snapshot().revealed, false);

  fixture.window.dispatch("keydown", { key: "a" });
  fixture.document.dispatch("focusin", urlbarInput);
  assert.equal(controller.snapshot().revealed, true);

  controller.dispose();
});

test("Urlbar handoff reveals before focus and releases only after native focus leaves", async () => {
  const fixture = createFixture();
  const controller = createNativeUiController({
    window: fixture.window,
    frame: fixture.frame,
    onError: assert.fail,
  });
  fixture.document.documentElement.setAttribute("data-fennevia-active", "");

  assert.equal(controller.revealForUrlbar(), true);
  assert.equal(
    fixture.document.documentElement.hasAttribute(nativeUiAttributes.revealed),
    true,
  );
  fixture.window.gURLBar.focused = true;
  fixture.window.flushAnimationFrames();
  await waitForNativeHide();
  assert.equal(controller.snapshot().revealed, true);

  fixture.window.gURLBar.focused = false;
  fixture.document.dispatch("focusout", fixture.navTarget, {
    relatedTarget: fixture.browser,
  });
  await waitForNativeHide();
  assert.equal(controller.snapshot().revealed, false);

  controller.dispose();
});

test("intentional native access popups and an open unsupported sidebar hold the reversible reveal", async () => {
  const fixture = createFixture();
  const controller = createNativeUiController({
    window: fixture.window,
    frame: fixture.frame,
    onError: assert.fail,
  });
  fixture.document.documentElement.setAttribute("data-fennevia-active", "");

  fixture.document.activeElement = fixture.navTarget;
  fixture.document.dispatch("focusin", fixture.navTarget);
  assert.equal(controller.snapshot().revealed, true);
  fixture.document.activeElement = fixture.browser;
  fixture.document.dispatch("focusin", fixture.browser);
  await waitForNativeHide();
  assert.equal(controller.snapshot().revealed, false);

  const panel = append(
    fixture.document,
    fixture.document.body,
    XUL_NAMESPACE,
    "panel",
    "test-native-panel",
  );
  assert.equal(controller.revealForToolbar(), true);
  panel.anchorNode = fixture.navTarget;
  panel.setAttribute("state", "showing");
  fixture.document.dispatch("popupshowing", panel);
  assert.equal(controller.snapshot().revealed, true);
  assert.equal(controller.snapshot().openPopupCount, 1);

  panel.setAttribute("state", "closed");
  fixture.document.dispatch("popuphidden", panel);
  fixture.window.flushAnimationFrames();
  await waitForNativeHide();
  assert.equal(controller.snapshot().revealed, false);

  fixture.sidebarBox.removeAttribute("hidden");
  assert.equal(controller.snapshot().revealed, true);
  fixture.sidebarBox.setAttribute("hidden", "true");
  assert.equal(controller.snapshot().revealed, false);

  controller.dispose();
});

test("only an explicitly opened horizontal hide-on-close launcher reveals native UI without a sidebar panel", async () => {
  const { window, frame, document, sidebarContainer, sidebarBox } =
    createFixture();
  const launcher = {
    sidebarVerticalTabsEnabled: false,
    sidebarRevampVisibility: "hide-on-close",
    launcherVisible: true,
  };
  window.SidebarController = launcher;
  const controller = createNativeUiController({
    window,
    frame,
    onError: assert.fail,
  });
  try {
    document.documentElement.setAttribute("data-fennevia-active", "");
    assert.equal(sidebarBox.hidden, true);
    assert.equal(controller.snapshot().revealed, false);
    // Firefox can retain launcherVisible after switching back from
    // vertical tabs, and even restore that value at the next startup.
    sidebarContainer.removeAttribute("hidden");
    assert.equal(controller.snapshot().revealed, false);
    await controller.activateSidebar(() => assert.fail("already open"));
    assert.equal(controller.snapshot().revealed, true);
    await controller.activateSidebar(() => {
      launcher.launcherVisible = false;
      sidebarContainer.setAttribute("hidden", "true");
    });
    assert.equal(controller.snapshot().revealed, false);
    launcher.waitUntilStable = async () => {
      launcher.launcherVisible = true;
      sidebarContainer.removeAttribute("hidden");
    };
    await controller.activateSidebar(() => {});
    assert.equal(controller.snapshot().revealed, true);
    sidebarContainer.setAttribute("hidden", "true");
    assert.equal(controller.snapshot().revealed, false);

    for (const [reason, state] of [
      ["vertical tabs", { ...launcher, sidebarVerticalTabsEnabled: true }],
      [
        "permanent launcher",
        { ...launcher, sidebarRevampVisibility: "always-show" },
      ],
      [
        "hidden launcher",
        {
          ...launcher,
          launcherVisible: false,
          waitUntilStable: async () => {},
        },
      ],
      ["missing controller", undefined],
    ]) {
      window.SidebarController = state;
      sidebarContainer.removeAttribute("hidden");
      let called = false;
      await controller.activateSidebar(() => {
        called = true;
      });
      assert.equal(called, true, reason);
      assert.equal(controller.snapshot().revealed, false, reason);
      sidebarContainer.setAttribute("hidden", "true");
    }
  } finally {
    controller.dispose();
  }
});

test("a pending sidebar transition cannot reveal native UI after disposal", async () => {
  const { window, frame, sidebarContainer } = createFixture();
  const pending = Promise.withResolvers();
  window.SidebarController = {
    sidebarVerticalTabsEnabled: false,
    sidebarRevampVisibility: "hide-on-close",
    launcherVisible: false,
    waitUntilStable: () => pending.promise,
  };
  const controller = createNativeUiController({
    window,
    frame,
    onError: assert.fail,
  });
  const opening = controller.activateSidebar(() => {
    window.SidebarController.launcherVisible = true;
    sidebarContainer.removeAttribute("hidden");
  });
  controller.dispose();
  pending.resolve();
  await opening;
  assert.equal(controller.snapshot().revealed, false);
});

test("only the live group creation panel is repositioned before popupshown", async () => {
  const fixture = createFixture();
  const { document, frame, window } = fixture;
  const owner = append(
    document,
    document.body,
    XUL_NAMESPACE,
    "tabgroup-menu",
    "tab-group-editor",
  );
  const panel = append(document, owner, XUL_NAMESPACE, "panel", "");
  const controller = createNativeUiController({
    window,
    frame,
    onError: assert.fail,
  });
  document.documentElement.setAttribute("data-fennevia-active", "");
  const showing = () => {
    panel.state = "showing";
    panel.anchorNode = fixture.navTarget;
    document.dispatch("popupshowing", panel);
  };
  const close = () => {
    panel.state = "closed";
    document.dispatch("popuphidden", panel);
  };
  try {
    owner.panel = panel;
    owner.createMode = false;
    showing();
    await Promise.resolve();
    assert.equal(panel.moveToAnchorCalls.length, 0);
    close();
    owner.createMode = true;
    showing();
    close();
    await Promise.resolve();
    assert.equal(panel.moveToAnchorCalls.length, 0);
    showing();
    assert.equal(panel.moveToAnchorCalls.length, 0);
    await Promise.resolve();
    assert.equal(
      panel.anchorNode,
      document.getElementById(nativeUiPopupAnchorId),
    );
    assert.equal(controller.snapshot().proxiedPopupCount, 1);
    panel.state = "open";
    document.dispatch("popupshown", panel);
    close();
    assert.equal(controller.snapshot().proxiedPopupCount, 0);
    showing();
    controller.dispose();
    await Promise.resolve();
    assert.equal(panel.moveToAnchorCalls.length, 1);
  } finally {
    controller.dispose();
  }
});

test("ordinary hidden-toolbox popups use the project proxy anchor without revealing native chrome", async () => {
  const fixture = createFixture();
  const controller = createNativeUiController({
    window: fixture.window,
    frame: fixture.frame,
    onError: assert.fail,
  });
  fixture.document.documentElement.setAttribute("data-fennevia-active", "");
  const proxyAnchor = fixture.document.getElementById(nativeUiPopupAnchorId);

  const exercisePopup = async ({ id, useDocumentPopupNode = false }) => {
    const panel = append(
      fixture.document,
      fixture.document.body,
      XUL_NAMESPACE,
      "panel",
      id,
    );
    if (useDocumentPopupNode) {
      fixture.document.popupNode = fixture.navTarget;
    } else {
      panel.anchorNode = fixture.navTarget;
    }
    panel.setAttribute("state", "showing");
    fixture.document.dispatch("popupshowing", panel);
    assert.equal(controller.snapshot().revealed, false);
    assert.equal(controller.snapshot().openPopupCount, 0);
    assert.equal(controller.snapshot().pendingPopupProxyCount, 1);

    panel.setAttribute("state", "open");
    fixture.document.dispatch("popupshown", panel);
    await delay(20);
    assert.equal(panel.anchorNode, proxyAnchor);
    assert.deepEqual(panel.moveToAnchorCalls.at(-1), [
      proxyAnchor,
      "after_end",
      0,
      0,
    ]);
    assert.equal(controller.snapshot().revealed, false);
    assert.equal(controller.snapshot().pendingPopupProxyCount, 0);
    assert.equal(controller.snapshot().proxiedPopupCount, 1);

    panel.setAttribute("state", "closed");
    fixture.document.dispatch("popuphidden", panel);
    fixture.document.popupNode = null;
    await waitForNativeHide();
    assert.equal(controller.snapshot().proxiedPopupCount, 0);
    panel.remove();
  };

  await exercisePopup({ id: "full-page-translations-panel" });
  await exercisePopup({ id: "editBookmarkPanel" });

  controller.dispose();
});

test("Firefox security notifications are pre-anchored without a post-show move and fail open otherwise", async () => {
  const fixture = createFixture();
  const anchorCalls = [];
  const originalGetVisibleAnchorElement = function (anchorElement) {
    anchorCalls.push(anchorElement);
    return anchorElement;
  };
  const popupNotifications = {
    _getVisibleAnchorElement: originalGetVisibleAnchorElement,
  };
  fixture.window.PopupNotifications = popupNotifications;
  const controller = createNativeUiController({
    window: fixture.window,
    frame: fixture.frame,
    onError: assert.fail,
  });
  fixture.document.documentElement.setAttribute("data-fennevia-active", "");
  const proxyAnchor = fixture.document.getElementById(nativeUiPopupAnchorId);
  const panel = append(
    fixture.document,
    fixture.document.body,
    XUL_NAMESPACE,
    "panel",
    "notification-popup",
  );
  panel.anchorNode = popupNotifications._getVisibleAnchorElement(
    fixture.navTarget,
  );
  assert.equal(panel.anchorNode, proxyAnchor);
  assert.deepEqual(anchorCalls, [fixture.navTarget]);
  panel.setAttribute("state", "showing");
  fixture.document.dispatch("popupshowing", panel);

  assert.equal(controller.snapshot().revealed, false);
  assert.equal(controller.snapshot().openPopupCount, 0);
  assert.equal(controller.snapshot().pendingPopupProxyCount, 0);
  assert.equal(controller.snapshot().proxiedPopupCount, 1);

  panel.setAttribute("state", "open");
  fixture.document.dispatch("popupshown", panel);
  await delay(20);

  assert.equal(panel.moveToAnchorCalls.length, 0);
  assert.equal(controller.snapshot().revealed, false);
  assert.equal(controller.snapshot().proxiedPopupCount, 1);

  panel.setAttribute("state", "closed");
  fixture.document.dispatch("popuphidden", panel);
  await waitForNativeHide();
  assert.equal(controller.snapshot().revealed, false);
  assert.equal(controller.snapshot().proxiedPopupCount, 0);

  const projectHost = append(
    fixture.document,
    fixture.frame,
    XHTML_NAMESPACE,
    "button",
    "security-notification-project-anchor",
  );
  panel.anchorNode = popupNotifications._getVisibleAnchorElement(projectHost);
  assert.equal(panel.anchorNode, projectHost);
  panel.setAttribute("state", "showing");
  fixture.document.dispatch("popupshowing", panel);
  assert.equal(controller.snapshot().revealed, true);
  panel.setAttribute("state", "open");
  fixture.document.dispatch("popupshown", panel);
  await delay(20);
  assert.equal(panel.moveToAnchorCalls.length, 0);
  panel.setAttribute("state", "closed");
  fixture.document.dispatch("popuphidden", panel);
  await waitForNativeHide();
  assert.equal(controller.snapshot().revealed, false);
  controller.dispose();
  assert.equal(
    popupNotifications._getVisibleAnchorElement,
    originalGetVisibleAnchorElement,
  );
});

test("the PopupNotifications lazy getter is preserved until Firefox first requests it", () => {
  const fixture = createFixture();
  let getterCalls = 0;
  const originalGetVisibleAnchorElement = (anchorElement) => anchorElement;
  const popupNotifications = {
    _getVisibleAnchorElement: originalGetVisibleAnchorElement,
  };
  const originalGetter = function () {
    getterCalls += 1;
    Object.defineProperty(this, "PopupNotifications", {
      configurable: true,
      enumerable: true,
      value: popupNotifications,
      writable: true,
    });
    return popupNotifications;
  };
  Object.defineProperty(fixture.window, "PopupNotifications", {
    configurable: true,
    enumerable: true,
    get: originalGetter,
  });

  const controller = createNativeUiController({
    window: fixture.window,
    frame: fixture.frame,
    onError: assert.fail,
  });
  fixture.document.documentElement.setAttribute("data-fennevia-active", "");
  assert.equal(getterCalls, 0);
  assert.notEqual(
    Object.getOwnPropertyDescriptor(fixture.window, "PopupNotifications").get,
    originalGetter,
  );

  const owner = fixture.window.PopupNotifications;
  const proxyAnchor = fixture.document.getElementById(nativeUiPopupAnchorId);
  assert.equal(getterCalls, 1);
  assert.equal(owner._getVisibleAnchorElement(fixture.navTarget), proxyAnchor);

  controller.dispose();
  assert.equal(owner._getVisibleAnchorElement, originalGetVisibleAnchorElement);
  assert.equal(fixture.window.PopupNotifications, popupNotifications);
  assert.equal(getterCalls, 1);
});

test("disposing before PopupNotifications materializes restores its lazy getter", () => {
  const fixture = createFixture();
  const originalGetter = () => ({
    _getVisibleAnchorElement: (anchorElement) => anchorElement,
  });
  Object.defineProperty(fixture.window, "PopupNotifications", {
    configurable: true,
    get: originalGetter,
  });
  const controller = createNativeUiController({
    window: fixture.window,
    frame: fixture.frame,
    onError: assert.fail,
  });

  controller.dispose();

  assert.equal(
    Object.getOwnPropertyDescriptor(fixture.window, "PopupNotifications").get,
    originalGetter,
  );
});

test("a feature-specific popup re-anchor wins over the deferred generic proxy", async () => {
  const fixture = createFixture();
  const controller = createNativeUiController({
    window: fixture.window,
    frame: fixture.frame,
    onError: assert.fail,
  });
  fixture.document.documentElement.setAttribute("data-fennevia-active", "");
  const host = append(
    fixture.document,
    fixture.frame,
    XHTML_NAMESPACE,
    "button",
    "fennevia-widget-button",
  );
  const panel = append(
    fixture.document,
    fixture.document.body,
    XUL_NAMESPACE,
    "panel",
    "widget-panel",
  );
  fixture.document.addEventListener("popupshown", (event) => {
    if (event.originalTarget === panel) {
      panel.moveToAnchor(host, "after_end", 0, 0);
    }
  });

  panel.anchorNode = fixture.navTarget;
  panel.setAttribute("state", "showing");
  fixture.document.dispatch("popupshowing", panel);
  panel.setAttribute("state", "open");
  fixture.document.dispatch("popupshown", panel);
  await delay(20);

  assert.equal(panel.anchorNode, host);
  assert.equal(controller.snapshot().pendingPopupProxyCount, 0);
  assert.equal(controller.snapshot().proxiedPopupCount, 0);
  assert.equal(controller.snapshot().revealed, false);

  controller.dispose();
});

test("disposing while a popup proxy is pending cancels the move and forgets the popup", async () => {
  const fixture = createFixture();
  const controller = createNativeUiController({
    window: fixture.window,
    frame: fixture.frame,
    onError: assert.fail,
  });
  fixture.document.documentElement.setAttribute("data-fennevia-active", "");
  const panel = append(
    fixture.document,
    fixture.document.body,
    XUL_NAMESPACE,
    "panel",
    "pending-native-panel",
  );
  panel.anchorNode = fixture.navTarget;
  panel.setAttribute("state", "showing");
  fixture.document.dispatch("popupshowing", panel);
  panel.setAttribute("state", "open");
  fixture.document.dispatch("popupshown", panel);

  assert.equal(controller.snapshot().pendingPopupProxyCount, 1);
  assert.equal(fixture.window.pendingTimerCount(), 1);
  assert.equal(controller.dispose(), true);
  assert.equal(fixture.window.pendingTimerCount(), 0);
  await delay(20);
  assert.equal(panel.anchorNode, fixture.navTarget);
  assert.equal(panel.moveToAnchorCalls.length, 0);
});

test("an explicit nested-popup anchor wins over a stale document popup node", () => {
  const fixture = createFixture();
  const controller = createNativeUiController({
    window: fixture.window,
    frame: fixture.frame,
    onError: assert.fail,
  });
  fixture.document.documentElement.setAttribute("data-fennevia-active", "");
  const parentPanel = append(
    fixture.document,
    fixture.document.body,
    XUL_NAMESPACE,
    "panel",
    "parent-panel",
  );
  const nestedButton = append(
    fixture.document,
    parentPanel,
    XUL_NAMESPACE,
    "toolbarbutton",
    "nested-settings-button",
  );
  const nestedMenu = append(
    fixture.document,
    fixture.document.body,
    XUL_NAMESPACE,
    "menupopup",
    "nested-settings-menu",
  );
  nestedMenu.anchorNode = nestedButton;
  fixture.document.popupNode = fixture.navTarget;
  nestedMenu.setAttribute("state", "showing");

  fixture.document.dispatch("popupshowing", nestedMenu);

  assert.equal(controller.snapshot().pendingPopupProxyCount, 0);
  assert.equal(controller.snapshot().openPopupCount, 0);
  assert.equal(controller.snapshot().revealed, false);

  controller.dispose();
});

test("unsupported or failed popup proxying fails open to Firefox chrome", async () => {
  const missingFixture = createFixture();
  const missingController = createNativeUiController({
    window: missingFixture.window,
    frame: missingFixture.frame,
    onError: assert.fail,
  });
  missingFixture.document.documentElement.setAttribute(
    "data-fennevia-active",
    "",
  );
  const unsupportedPanel = append(
    missingFixture.document,
    missingFixture.document.body,
    XUL_NAMESPACE,
    "panel",
    "unsupported-native-panel",
  );
  unsupportedPanel.moveToAnchor = undefined;
  unsupportedPanel.anchorNode = missingFixture.navTarget;
  unsupportedPanel.setAttribute("state", "showing");
  missingFixture.document.dispatch("popupshowing", unsupportedPanel);
  assert.equal(missingController.snapshot().revealed, true);
  assert.equal(missingController.snapshot().openPopupCount, 1);
  missingController.dispose();

  const failedFixture = createFixture();
  const errors = [];
  const failedController = createNativeUiController({
    window: failedFixture.window,
    frame: failedFixture.frame,
    onError: (error) => errors.push(error),
  });
  failedFixture.document.documentElement.setAttribute(
    "data-fennevia-active",
    "",
  );
  const failedPanel = append(
    failedFixture.document,
    failedFixture.document.body,
    XUL_NAMESPACE,
    "panel",
    "failed-native-panel",
  );
  failedPanel.anchorNode = failedFixture.navTarget;
  failedPanel.moveToAnchor = () => {
    throw new Error("synthetic move failure");
  };
  failedPanel.setAttribute("state", "showing");
  failedFixture.document.dispatch("popupshowing", failedPanel);
  failedPanel.setAttribute("state", "open");
  failedFixture.document.dispatch("popupshown", failedPanel);
  await delay(20);

  assert.equal(errors.length, 1);
  assert.equal(errors[0].fenneviaCode, "FENNEVIA_NATIVE_UI_POPUP_PROXY_FAILED");
  assert.equal(failedController.snapshot().suspended, true);
  assert.equal(failedController.snapshot().revealed, false);
  failedController.dispose();
});

test("Fennevia-anchored and token-listed panels do not reveal native chrome", async () => {
  const fixture = createFixture();
  const controller = createNativeUiController({
    window: fixture.window,
    frame: fixture.frame,
    onError: assert.fail,
  });
  fixture.document.documentElement.setAttribute("data-fennevia-active", "");

  const host = append(
    fixture.document,
    fixture.frame,
    XHTML_NAMESPACE,
    "button",
    "fennevia-extensions-button",
  );
  const panel = append(
    fixture.document,
    fixture.document.body,
    XUL_NAMESPACE,
    "panel",
    "appMenu-popup",
  );
  panel.anchorNode = host;
  panel.setAttribute("state", "showing");
  fixture.document.dispatch("popupshowing", panel);
  assert.equal(controller.snapshot().revealed, false);
  assert.equal(controller.snapshot().openPopupCount, 0);

  const nativeAnchored = append(
    fixture.document,
    fixture.document.body,
    XUL_NAMESPACE,
    "panel",
    "downloadsPanel",
  );
  nativeAnchored.anchorNode = fixture.navTarget;
  assert.equal(controller.beginPopupHandoff("downloadsPanel"), true);
  assert.equal(controller.snapshot().popupHandoffCount, 1);
  nativeAnchored.setAttribute("state", "showing");
  fixture.document.dispatch("popupshowing", nativeAnchored);
  assert.equal(controller.snapshot().revealed, false);
  assert.equal(controller.snapshot().openPopupCount, 0);
  assert.equal(controller.endPopupHandoff("downloadsPanel"), true);
  assert.equal(controller.snapshot().popupHandoffCount, 0);

  controller.dispose();
});

test("customize, DOM fullscreen, and unknown modal state suspend hiding fail-open", () => {
  const fixture = createFixture();
  const controller = createNativeUiController({
    window: fixture.window,
    frame: fixture.frame,
    onError: assert.fail,
  });
  const root = fixture.document.documentElement;
  root.setAttribute("data-fennevia-active", "");

  fixture.toolbox.dispatch("beforecustomization");
  root.setAttribute("customizing", "");
  assert.equal(controller.snapshot().suspensionReason, "customize-mode");
  root.removeAttribute("customizing");
  assert.equal(controller.snapshot().suspended, true);
  fixture.toolbox.dispatch("aftercustomization");
  assert.equal(controller.snapshot().suspended, false);

  root.setAttribute("inDOMFullscreen", "");
  assert.equal(controller.snapshot().suspensionReason, "dom-fullscreen");
  assert.equal(controller.revealForUrlbar(), false);
  assert.equal(controller.revealForToolbar(), false);
  root.removeAttribute("inDOMFullscreen");
  assert.equal(controller.snapshot().suspended, false);

  root.setAttribute("window-modal-open", "");
  assert.equal(controller.snapshot().suspensionReason, "native-dialog");
  assert.equal(controller.snapshot().suspended, true);
  root.removeAttribute("window-modal-open");
  assert.equal(controller.snapshot().suspended, false);

  controller.dispose();
});

test("a closed window-modal dialog does not keep native hiding suspended", () => {
  const fixture = createFixture();
  const dialog = append(
    fixture.document,
    fixture.document.body,
    XHTML_NAMESPACE,
    "dialog",
    "window-modal-dialog",
  );
  const controller = createNativeUiController({
    window: fixture.window,
    frame: fixture.frame,
    onError: assert.fail,
  });
  const root = fixture.document.documentElement;
  root.setAttribute("data-fennevia-active", "");

  root.setAttribute("window-modal-open", "");
  assert.equal(controller.snapshot().suspensionReason, null);
  assert.equal(controller.snapshot().suspended, false);

  dialog.setAttribute("open", "");
  assert.equal(controller.snapshot().suspensionReason, "native-dialog");
  assert.equal(controller.snapshot().suspended, false);
  dialog.removeAttribute("open");
  assert.equal(controller.snapshot().suspended, false);
  assert.equal(root.hasAttribute("window-modal-open"), true);

  controller.dispose();
});

test("window-modal close unsuspends even if window.closed is spuriously true", () => {
  const fixture = createFixture();
  const dialog = append(
    fixture.document,
    fixture.document.body,
    XHTML_NAMESPACE,
    "dialog",
    "window-modal-dialog",
  );
  const controller = createNativeUiController({
    window: fixture.window,
    frame: fixture.frame,
    onError: assert.fail,
  });
  const root = fixture.document.documentElement;
  root.setAttribute("data-fennevia-active", "");
  dialog.setAttribute("open", "");
  assert.equal(controller.snapshot().suspensionReason, "native-dialog");

  fixture.window.closed = true;
  dialog.removeAttribute("open");
  dialog.dispatch("close");
  assert.equal(controller.snapshot().suspended, false);
  assert.equal(root.hasAttribute(nativeUiAttributes.suspended), false);

  controller.dispose();
});

test("dialog focus restoration cannot leave a stale native reveal hold", () => {
  const fixture = createFixture();
  const dialog = append(
    fixture.document,
    fixture.document.body,
    XHTML_NAMESPACE,
    "dialog",
    "window-modal-dialog",
  );
  const controller = createNativeUiController({
    window: fixture.window,
    frame: fixture.frame,
    onError: assert.fail,
  });
  const root = fixture.document.documentElement;
  root.setAttribute("data-fennevia-active", "");
  fixture.window.dispatch("keydown", { key: "a" });
  dialog.setAttribute("open", "");
  fixture.document.dispatch("focusin", fixture.navTarget);
  dialog.removeAttribute("open");
  dialog.dispatch("close");
  assert.equal(controller.snapshot().revealed, false);
  assert.equal(controller.snapshot().suspended, false);
  controller.dispose();
});

test("known tab dialogs keep resting chrome hidden and preserve full failure fallback", () => {
  const fixture = createFixture();
  const errors = [];
  const controller = createNativeUiController({
    window: fixture.window,
    frame: fixture.frame,
    onError: (error) => errors.push(error),
  });
  const root = fixture.document.documentElement;
  root.setAttribute("data-fennevia-active", "");
  const tabBrowser = append(
    fixture.document,
    fixture.browser,
    XUL_NAMESPACE,
    "browser",
    null,
  );
  tabBrowser.setAttribute("tabDialogShowing", "true");
  assert.equal(controller.snapshot().suspensionReason, "native-dialog");
  assert.equal(controller.snapshot().suspended, false);
  assert.equal(controller.snapshot().revealed, false);
  const style = fixture.document.getElementById(nativeUiStyleId);
  style.textContent = ":root { color: red; }";
  assert.equal(errors.length, 1);
  assert.equal(controller.snapshot().failed, true);
  assert.equal(controller.snapshot().suspended, true);
  tabBrowser.removeAttribute("tabDialogShowing");
  fixture.window.dispatch("DOMModalDialogClosed");
  assert.equal(controller.snapshot().suspended, true);
  controller.dispose();
  assert.equal(fixture.window.pendingTimerCount(), 0);
});

test("dialogs preserve intentional native access and cancel a pending handoff callback", () => {
  const fixture = createFixture();
  const dialog = append(
    fixture.document,
    fixture.document.body,
    XHTML_NAMESPACE,
    "dialog",
    "window-modal-dialog",
  );
  const controller = createNativeUiController({
    window: fixture.window,
    frame: fixture.frame,
    onError: assert.fail,
  });
  fixture.document.documentElement.setAttribute("data-fennevia-active", "");
  fixture.document.activeElement = fixture.navTarget;
  controller.revealForToolbar();
  assert.equal(fixture.window.pendingAnimationFrameCount(), 1);
  dialog.setAttribute("open", "");
  assert.equal(controller.snapshot().suspended, true);
  assert.equal(fixture.window.pendingAnimationFrameCount(), 0);
  fixture.document.dispatch("focusin", fixture.navTarget);
  dialog.removeAttribute("open");
  assert.equal(controller.snapshot().revealed, true);
  fixture.document.activeElement = fixture.browser;
  fixture.document.dispatch("focusout", fixture.navTarget, {
    relatedTarget: fixture.browser,
  });
  controller.dispose();
  assert.equal(fixture.window.pendingTimerCount(), 0);
});

test("partial activation CSS suspends native hiding and reports one deterministic failure", () => {
  const fixture = createFixture();
  const errors = [];
  const controller = createNativeUiController({
    window: fixture.window,
    frame: fixture.frame,
    onError: (error) => errors.push(error),
  });
  const root = fixture.document.documentElement;
  root.setAttribute("data-fennevia-active", "");
  const style = fixture.document.getElementById(nativeUiStyleId);

  style.textContent =
    ":root[data-fennevia-active] #PersonalToolbar { visibility: collapse !important; }";

  assert.equal(errors.length, 1);
  assert.equal(errors[0].fenneviaCode, "FENNEVIA_NATIVE_UI_STYLE_PARTIAL");
  assert.equal(root.hasAttribute(nativeUiAttributes.suspended), true);
  assert.equal(root.hasAttribute(nativeUiAttributes.revealed), false);

  controller.dispose();
  assert.equal(root.hasAttribute(nativeUiAttributes.suspended), false);
});

test("popup proxy anchor mutation suspends native hiding and reports one deterministic failure", () => {
  const fixture = createFixture();
  const errors = [];
  const controller = createNativeUiController({
    window: fixture.window,
    frame: fixture.frame,
    onError: (error) => errors.push(error),
  });
  const root = fixture.document.documentElement;
  root.setAttribute("data-fennevia-active", "");
  const popupProxyAnchor = fixture.document.getElementById(
    nativeUiPopupAnchorId,
  );

  popupProxyAnchor.setAttribute("style", "position: fixed;");

  assert.equal(errors.length, 1);
  assert.equal(
    errors[0].fenneviaCode,
    "FENNEVIA_NATIVE_UI_POPUP_PROXY_INVALID",
  );
  assert.equal(root.hasAttribute(nativeUiAttributes.suspended), true);
  assert.equal(root.hasAttribute(nativeUiAttributes.revealed), false);

  controller.dispose();
  assert.equal(root.hasAttribute(nativeUiAttributes.suspended), false);
});

test("stable native structure drift fails open while window teardown does not", async () => {
  const driftFixture = createFixture();
  const driftErrors = [];
  const driftController = createNativeUiController({
    window: driftFixture.window,
    frame: driftFixture.frame,
    onError: (error) => driftErrors.push(error),
  });
  driftFixture.document.documentElement.setAttribute(
    "data-fennevia-active",
    "",
  );
  driftFixture.window.dispatch("unload", { target: { nodeType: 9 } });
  driftFixture.sidebarMain.remove();
  await delay(20);
  assert.equal(driftErrors.length, 1);
  assert.equal(
    driftErrors[0].fenneviaCode,
    "FENNEVIA_NATIVE_UI_TARGET_INVALID",
  );
  assert.equal(
    driftFixture.document.documentElement.hasAttribute(
      nativeUiAttributes.suspended,
    ),
    true,
  );
  driftController.dispose();

  const teardownFixture = createFixture();
  const teardownErrors = [];
  const teardownController = createNativeUiController({
    window: teardownFixture.window,
    frame: teardownFixture.frame,
    onError: (error) => teardownErrors.push(error),
  });
  teardownFixture.window.dispatch("unload");
  teardownFixture.sidebarMain.remove();
  await delay(20);
  assert.deepEqual(teardownErrors, []);
  assert.equal(teardownController.dispose(), true);
});
