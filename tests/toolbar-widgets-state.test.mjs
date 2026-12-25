import assert from "node:assert/strict";
import { test } from "bun:test";

import {
  copyToolbarStylePartial,
  copyShellPanelConfigPartial,
  copyShellPanelConfigSnapshot,
  copyToolbarPaletteEntrySnapshot,
  copyToolbarWidgetPartSnapshot,
  copyToolbarWidgetSnapshot,
  copyToolbarWidgetsEditOperation,
  copyToolbarWidgetsSnapshot,
  createBrowserToolbarWidgetsState,
  createBrowserToolbarWidgetsStateAdapter,
  createDefaultToolbarStyle,
  createDefaultShellPanelConfig,
  createEmptyToolbarLayoutZones,
  createUnavailableToolbarWidgetsSnapshot,
  defaultProjectWidgetStyle,
  defaultToolbarLayoutDirection,
  findToolbarLayoutInstance,
  isInteractiveToolbarWidget,
  isProjectWidgetStyle,
  isToolbarOptionalPanelEnabled,
  isToolbarWidgetKind,
  reduceBrowserToolbarWidgetsState,
  projectWidgetStyleOptions,
  toolbarLayoutContainsProjectWidget,
  toolbarLayoutNodeAt,
  toolbarLayoutParent,
} from "../src/app/toolbar-widgets-state.ts";

const extensionWidget = Object.freeze({
  badgeBackground: "rgb(217, 0, 0)",
  badgeText: "3",
  badgeTextColor: "rgb(255, 255, 255)",
  disabled: false,
  handle: "toolbar-widget-registry-1-handle-1",
  icon: "extension",
  iconUrl: "moz-extension://11111111-2222-3333-4444-555555555555/icon.png",
  kind: "extension-action",
  label: "Test Extension",
  missing: false,
  parts: Object.freeze([]),
  tooltip: "Test Extension tooltip",
});

const springWidget = Object.freeze({
  badgeBackground: "",
  badgeText: "",
  badgeTextColor: "",
  disabled: false,
  handle: "",
  icon: "",
  iconUrl: "",
  kind: "spring",
  label: "",
  missing: false,
  parts: Object.freeze([]),
  tooltip: "",
});

const bookmarksLauncher = Object.freeze({
  badgeBackground: "",
  badgeText: "",
  badgeTextColor: "",
  disabled: false,
  handle: "",
  icon: "bookmark",
  iconUrl: "",
  kind: "project",
  label: "Show bookmarks panel",
  missing: false,
  parts: Object.freeze([]),
  tooltip: "Reveal the Fennevia bookmarks panel",
});

const missingWidget = Object.freeze({
  badgeBackground: "",
  badgeText: "",
  badgeTextColor: "",
  disabled: true,
  handle: "",
  icon: "generic",
  iconUrl: "",
  kind: "built-in",
  label: "Toolbar item",
  missing: true,
  parts: Object.freeze([]),
  tooltip: "Toolbar item",
});

const zoomOutPart = Object.freeze({
  disabled: false,
  handle: "toolbar-widget-registry-1-handle-3",
  icon: "zoom-out",
  iconUrl: "chrome://global/skin/icons/minus.svg",
  kind: "built-in",
  label: "Zoom out",
  tooltip: "Zoom out (Ctrl+-)",
  valueText: "",
});

const compoundWidget = Object.freeze({
  ...extensionWidget,
  badgeBackground: "",
  badgeText: "",
  badgeTextColor: "",
  handle: "toolbar-widget-registry-1-handle-2",
  icon: "zoom",
  iconUrl: "",
  kind: "built-in",
  label: "Zoom",
  parts: Object.freeze([zoomOutPart]),
  tooltip: "Zoom controls",
});

const paletteEntry = Object.freeze({
  featureGroup: "",
  icon: "print",
  iconUrl: "",
  kind: "built-in",
  label: "Print",
  token: "palette-1",
});

const emptySnapshot = createUnavailableToolbarWidgetsSnapshot();

test("recursive layout helpers preserve paths, parents, and container axes", () => {
  const layout = Object.freeze({
    ...createEmptyToolbarLayoutZones(),
    top: Object.freeze([
      Object.freeze({
        children: Object.freeze([
          Object.freeze({
            instanceId: "layout-2",
            projectId: "tabs",
            type: "item",
            widget: bookmarksLauncher,
          }),
          Object.freeze({
            children: Object.freeze([
              Object.freeze({
                children: Object.freeze([
                  Object.freeze({
                    instanceId: "layout-5",
                    projectId: "customize-shell",
                    type: "item",
                    widget: bookmarksLauncher,
                  }),
                ]),
                instanceId: "layout-4",
                kind: "center",
                type: "wrapper",
              }),
            ]),
            direction: "column",
            instanceId: "layout-3",
            type: "container",
          }),
        ]),
        direction: "row",
        instanceId: "layout-1",
        type: "container",
      }),
    ]),
  });

  assert.deepEqual(findToolbarLayoutInstance(layout, "layout-5"), {
    path: [0, 1, 0, 0],
    zone: "top",
  });
  assert.equal(findToolbarLayoutInstance(layout, ""), null);
  assert.equal(findToolbarLayoutInstance(layout, "layout-99"), null);
  assert.equal(
    toolbarLayoutNodeAt(layout, { path: [0, 1, 0, 0], zone: "top" }),
    layout.top[0].children[1].children[0].children[0],
  );
  assert.equal(
    toolbarLayoutNodeAt(layout, { path: [0, 9], zone: "top" }),
    null,
  );
  assert.equal(
    toolbarLayoutNodeAt(layout, { path: [0, 0, 0], zone: "top" }),
    null,
  );
  assert.equal(toolbarLayoutContainsProjectWidget(layout.top, "tabs"), true);
  assert.equal(
    toolbarLayoutContainsProjectWidget(layout.top, "downloads-status"),
    false,
  );
  assert.deepEqual(
    toolbarLayoutParent(layout, { path: [0, 1, 0, 0], zone: "top" }),
    {
      children: layout.top[0].children[1].children[0].children,
      direction: "column",
      parentPath: [0, 1, 0],
    },
  );
  assert.deepEqual(toolbarLayoutParent(layout, { path: [0], zone: "top" }), {
    children: layout.top,
    direction: "row",
    parentPath: [],
  });
  assert.equal(
    toolbarLayoutParent(layout, { path: [0, 2, 0], zone: "top" }),
    null,
  );
  assert.equal(defaultToolbarLayoutDirection("left"), "column");
  assert.equal(defaultToolbarLayoutDirection("bottom"), "row");
  assert.equal(isToolbarOptionalPanelEnabled(true, 0, false), false);
  assert.equal(isToolbarOptionalPanelEnabled(true, 0, true), true);
  assert.equal(isToolbarOptionalPanelEnabled(false, 3, true), false);
  assert.equal(isToolbarOptionalPanelEnabled(true, 3, false), true);
});

test("project widget style registry is closed and widget-specific", () => {
  assert.deepEqual(projectWidgetStyleOptions("address-launcher"), [
    "address-only",
    "with-site-status",
  ]);
  assert.deepEqual(projectWidgetStyleOptions("tabs"), [
    "tabs-only",
    "with-new-tab",
  ]);
  assert.deepEqual(projectWidgetStyleOptions("back"), []);
  assert.equal(defaultProjectWidgetStyle("address-launcher"), "address-only");
  assert.equal(defaultProjectWidgetStyle("tabs"), "tabs-only");
  assert.equal(defaultProjectWidgetStyle("back"), "");
  assert.equal(
    isProjectWidgetStyle("address-launcher", "with-site-status"),
    true,
  );
  assert.equal(isProjectWidgetStyle("address-launcher", "with-new-tab"), false);
  assert.equal(isProjectWidgetStyle("tabs", "custom-class"), false);
});

const makeSnapshot = (topWidgets, overrides = {}) =>
  Object.freeze({
    allowMultiplePlacements: false,
    available: true,
    canEdit: true,
    layout: Object.freeze({
      ...createEmptyToolbarLayoutZones(),
      top: Object.freeze(
        topWidgets.map((widget, index) =>
          Object.freeze({
            instanceId: "layout-" + (index + 1),
            projectId: "",
            style: "",
            type: "item",
            widget,
          }),
        ),
      ),
    }),
    layoutState: "default",
    palette: Object.freeze([paletteEntry]),
    panels: createDefaultShellPanelConfig(),
    panelsCustomized: false,
    style: createDefaultToolbarStyle(),
    ...overrides,
  });

function createFakeBridge(overrides = {}) {
  const listeners = new Set();
  const popupListeners = new Set();
  const calls = [];
  const bridge = {
    async edit(operation) {
      calls.push(["edit", operation]);
      return true;
    },
    async invoke(handle, host, triggerEvent) {
      calls.push(["invoke", handle, host, triggerEvent]);
      return true;
    },
    snapshot() {
      calls.push(["snapshot"]);
      return emptySnapshot;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    subscribePopup(listener) {
      popupListeners.add(listener);
      return () => popupListeners.delete(listener);
    },
    ...overrides,
  };
  return { bridge, calls, listeners, popupListeners };
}

test("toolbar widget kind helpers classify interactivity", () => {
  assert.equal(isToolbarWidgetKind("extension-action"), true);
  assert.equal(isToolbarWidgetKind("built-in"), true);
  assert.equal(isToolbarWidgetKind("project"), true);
  assert.equal(isToolbarWidgetKind("fennevia"), false);
  assert.equal(isToolbarWidgetKind("spring"), true);
  assert.equal(isToolbarWidgetKind("navbar"), false);
  assert.equal(isToolbarWidgetKind(7), false);
  assert.equal(isInteractiveToolbarWidget(extensionWidget), true);
  assert.equal(isInteractiveToolbarWidget(bookmarksLauncher), false);
  assert.equal(isInteractiveToolbarWidget(springWidget), false);
  assert.equal(isInteractiveToolbarWidget(missingWidget), false);
});

test("copyToolbarWidgetSnapshot enforces bounded privacy-safe fields", () => {
  const copy = copyToolbarWidgetSnapshot(extensionWidget);
  assert.deepEqual(copy, extensionWidget);
  assert.ok(Object.isFrozen(copy));
  assert.deepEqual(
    copyToolbarWidgetSnapshot(bookmarksLauncher),
    bookmarksLauncher,
  );
  assert.deepEqual(copyToolbarWidgetSnapshot(missingWidget), missingWidget);
  const compoundCopy = copyToolbarWidgetSnapshot(compoundWidget);
  assert.deepEqual(compoundCopy, compoundWidget);
  assert.ok(Object.isFrozen(compoundCopy.parts));
  assert.deepEqual(copyToolbarWidgetPartSnapshot(zoomOutPart), zoomOutPart);

  assert.throws(
    () =>
      copyToolbarWidgetSnapshot({
        ...extensionWidget,
        parts: [zoomOutPart],
      }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_WIDGET_INVALID/u,
  );
  assert.throws(
    () =>
      copyToolbarWidgetSnapshot({
        ...compoundWidget,
        parts: [zoomOutPart, zoomOutPart],
      }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_HANDLE_INVALID/u,
  );
  assert.throws(
    () =>
      copyToolbarWidgetSnapshot({
        ...compoundWidget,
        parts: [{ ...zoomOutPart, handle: compoundWidget.handle }],
      }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_HANDLE_INVALID/u,
  );
  assert.throws(
    () => copyToolbarWidgetPartSnapshot({ ...zoomOutPart, handle: "" }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_WIDGET_INVALID/u,
  );
  assert.throws(
    () =>
      copyToolbarWidgetPartSnapshot({
        ...zoomOutPart,
        valueText: "100%",
      }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_WIDGET_INVALID/u,
  );

  assert.throws(
    () => copyToolbarWidgetSnapshot({ ...extensionWidget, kind: "custom" }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_WIDGET_INVALID/u,
  );
  assert.throws(
    () => copyToolbarWidgetSnapshot({ ...extensionWidget, handle: "" }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_HANDLE_INVALID/u,
  );
  assert.throws(
    () =>
      copyToolbarWidgetSnapshot({
        ...springWidget,
        handle: "toolbar-widget-registry-1-handle-2",
      }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_HANDLE_INVALID/u,
  );
  assert.throws(
    () =>
      copyToolbarWidgetSnapshot({
        ...bookmarksLauncher,
        handle: "toolbar-widget-registry-1-handle-2",
      }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_HANDLE_INVALID/u,
  );
  assert.throws(
    () => copyToolbarWidgetSnapshot({ ...bookmarksLauncher, kind: "fennevia" }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_WIDGET_INVALID/u,
  );
  assert.throws(
    () => copyToolbarWidgetSnapshot({ ...bookmarksLauncher, missing: true }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_WIDGET_INVALID/u,
  );
  assert.deepEqual(
    copyToolbarWidgetSnapshot({
      ...missingWidget,
      iconUrl: "chrome://browser/skin/save.svg",
      label: "Save Page",
      tooltip: "Save Page",
    }).iconUrl,
    "chrome://browser/skin/save.svg",
  );
  assert.deepEqual(
    copyToolbarWidgetSnapshot({
      ...missingWidget,
      iconUrl: "resource://gre/res/icon.svg",
    }).iconUrl,
    "resource://gre/res/icon.svg",
  );
  assert.throws(
    () =>
      copyToolbarWidgetSnapshot({
        ...extensionWidget,
        iconUrl: "data:image/png;base64,AAAA",
      }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_ICON_URL_INVALID/u,
  );
  assert.throws(
    () =>
      copyToolbarWidgetSnapshot({
        ...missingWidget,
        iconUrl: 'chrome://browser/skin/save".svg',
      }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_ICON_URL_INVALID/u,
  );
  assert.throws(
    () =>
      copyToolbarWidgetSnapshot({
        ...extensionWidget,
        badgeText: "123456789",
      }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_TEXT_INVALID/u,
  );
  assert.throws(
    () =>
      copyToolbarWidgetSnapshot({
        ...extensionWidget,
        label: "x".repeat(201),
      }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_TEXT_INVALID/u,
  );
  assert.equal(
    copyToolbarPaletteEntrySnapshot({
      ...paletteEntry,
      iconUrl: "chrome://browser/skin/save.svg",
    }).iconUrl,
    "chrome://browser/skin/save.svg",
  );
  assert.equal(
    copyToolbarPaletteEntrySnapshot({
      ...paletteEntry,
      featureGroup: "address",
      kind: "feature",
    }).kind,
    "feature",
  );
  assert.equal(
    copyToolbarPaletteEntrySnapshot({
      ...paletteEntry,
      featureGroup: "address",
      kind: "feature-companion",
    }).kind,
    "feature-companion",
  );
  assert.throws(
    () =>
      copyToolbarPaletteEntrySnapshot({
        ...paletteEntry,
        featureGroup: "address",
      }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_PALETTE_INVALID/u,
  );
  assert.throws(
    () =>
      copyToolbarPaletteEntrySnapshot({
        ...paletteEntry,
        kind: "feature",
      }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_PALETTE_INVALID/u,
  );
  assert.throws(
    () =>
      copyToolbarPaletteEntrySnapshot({
        ...paletteEntry,
        featureGroup: "unknown",
        kind: "feature",
      }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_PALETTE_INVALID/u,
  );
  assert.throws(
    () =>
      copyToolbarPaletteEntrySnapshot({
        ...paletteEntry,
        kind: "large",
      }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_PALETTE_INVALID/u,
  );
});

test("widgets, compound parts and palette entries enforce the same icon bounds", () => {
  const icon = "a".repeat(32);
  const iconUrl = "chrome://browser/skin/".padEnd(512, "x");
  for (const [copy, item] of [
    [copyToolbarWidgetSnapshot, extensionWidget],
    [copyToolbarWidgetPartSnapshot, zoomOutPart],
    [copyToolbarPaletteEntrySnapshot, paletteEntry],
  ]) {
    const valid = copy({ ...item, icon, iconUrl });
    assert.equal(valid.icon, icon);
    assert.equal(valid.iconUrl, iconUrl);
    assert.throws(
      () => copy({ ...item, icon: "Bad Icon!" }),
      /FENNEVIA_TOOLBAR_WIDGETS_STATE_ICON_INVALID/u,
    );
    assert.throws(
      () => copy({ ...item, iconUrl: "https://example.test/icon.png" }),
      /FENNEVIA_TOOLBAR_WIDGETS_STATE_ICON_URL_INVALID/u,
    );
    for (const overflow of [{ icon: icon + "x" }, { iconUrl: iconUrl + "x" }]) {
      assert.throws(
        () => copy({ ...item, ...overflow }),
        /FENNEVIA_TOOLBAR_WIDGETS_STATE_TEXT_INVALID/u,
      );
    }
  }
});

test("toolbar snapshot enforces per-container and total limits independently", () => {
  const rows = (...counts) => {
    let id = 0;
    const layout = {
      ...createEmptyToolbarLayoutZones(),
      top: counts.map((count) => ({
        type: "container",
        direction: "row",
        instanceId: "layout-" + ++id,
        children: Array.from({ length: count }, () => ({
          type: "item",
          instanceId: "layout-" + ++id,
          projectId: "",
          widget: springWidget,
        })),
      })),
    };
    return copyToolbarWidgetsSnapshot(makeSnapshot([], { layout }));
  };
  assert.equal(rows(48, 48, 29).layout.top[2].children.length, 29);
  assert.throws(
    () => rows(49),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_LAYOUT_INVALID/u,
  );
  assert.throws(
    () => rows(48, 48, 30),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_LAYOUT_INVALID/u,
  );
});

test("layout instance IDs are bounded and unique across edges", () => {
  const original = makeSnapshot([springWidget]);
  const withRightItem = (instanceId) =>
    copyToolbarWidgetsSnapshot({
      ...original,
      layout: {
        ...original.layout,
        right: [{ ...original.layout.top[0], instanceId }],
      },
    });
  assert.equal(
    withRightItem("layout-999999").layout.right[0].instanceId,
    "layout-999999",
  );
  for (const id of ["layout-1", "layout-01", "layout-0", "layout-1000000", 2]) {
    assert.throws(
      () => withRightItem(id),
      /FENNEVIA_TOOLBAR_WIDGETS_STATE_LAYOUT_INVALID/u,
    );
  }
});

test("copyToolbarWidgetsSnapshot validates the container shape", () => {
  const copy = copyToolbarWidgetsSnapshot(
    makeSnapshot([extensionWidget, springWidget]),
  );
  assert.equal(copy.available, true);
  assert.equal(copy.canEdit, true);
  assert.equal(copy.layout.top.length, 2);
  assert.equal(copy.palette[0].label, "Print");
  assert.equal(copy.style.theme, "auto");
  assert.ok(Object.isFrozen(copy));
  assert.ok(Object.isFrozen(copy.layout.top));
  assert.ok(Object.isFrozen(copy.palette));

  const wrapped = copyToolbarWidgetsSnapshot(
    makeSnapshot([], {
      layout: Object.freeze({
        ...createEmptyToolbarLayoutZones(),
        top: Object.freeze([
          Object.freeze({
            children: Object.freeze([]),
            instanceId: "layout-1",
            kind: "expanded",
            type: "wrapper",
          }),
        ]),
      }),
    }),
  );
  assert.equal(wrapped.layout.top[0].kind, "expanded");

  const paddedContainer = copyToolbarWidgetsSnapshot(
    makeSnapshot([], {
      layout: Object.freeze({
        ...createEmptyToolbarLayoutZones(),
        top: Object.freeze([
          Object.freeze({
            children: Object.freeze([]),
            direction: "row",
            instanceId: "layout-1",
            padding: "standard",
            type: "container",
          }),
        ]),
      }),
    }),
  );
  assert.equal(paddedContainer.layout.top[0].padding, "standard");
  const defaultContainer = copyToolbarWidgetsSnapshot(
    makeSnapshot([], {
      layout: {
        ...createEmptyToolbarLayoutZones(),
        top: [
          {
            children: [],
            direction: "column",
            instanceId: "layout-1",
            type: "container",
          },
        ],
      },
    }),
  );
  assert.equal(defaultContainer.layout.top[0].padding, "none");
  assert.throws(
    () =>
      copyToolbarWidgetsSnapshot(
        makeSnapshot([], {
          layout: {
            ...createEmptyToolbarLayoutZones(),
            top: [
              {
                children: [],
                direction: "row",
                instanceId: "layout-1",
                padding: "wide",
                type: "container",
              },
            ],
          },
        }),
      ),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_LAYOUT_INVALID/u,
  );

  const projectWidget = Object.freeze({
    ...bookmarksLauncher,
    kind: "project",
    label: "Address launcher",
  });
  const defaultStyled = copyToolbarWidgetsSnapshot(
    makeSnapshot([], {
      layout: Object.freeze({
        ...createEmptyToolbarLayoutZones(),
        top: Object.freeze([
          Object.freeze({
            instanceId: "layout-1",
            projectId: "address-launcher",
            type: "item",
            widget: projectWidget,
          }),
        ]),
      }),
    }),
  );
  assert.equal(defaultStyled.layout.top[0].style, "address-only");
  const customStyled = copyToolbarWidgetsSnapshot(
    makeSnapshot([], {
      layout: Object.freeze({
        ...createEmptyToolbarLayoutZones(),
        top: Object.freeze([
          Object.freeze({
            instanceId: "layout-1",
            projectId: "address-launcher",
            style: "with-site-status",
            type: "item",
            widget: projectWidget,
          }),
        ]),
      }),
    }),
  );
  assert.equal(customStyled.layout.top[0].style, "with-site-status");
  assert.throws(
    () =>
      copyToolbarWidgetsSnapshot(
        makeSnapshot([], {
          layout: {
            ...createEmptyToolbarLayoutZones(),
            top: [
              {
                instanceId: "layout-1",
                projectId: "address-launcher",
                style: "with-new-tab",
                type: "item",
                widget: projectWidget,
              },
            ],
          },
        }),
      ),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_LAYOUT_INVALID/u,
  );
  assert.throws(
    () =>
      copyToolbarWidgetsSnapshot(
        makeSnapshot([], {
          layout: {
            ...createEmptyToolbarLayoutZones(),
            top: [
              {
                instanceId: "layout-1",
                projectId: "address-launcher",
                style: "",
                type: "item",
                widget: projectWidget,
              },
            ],
          },
        }),
      ),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_LAYOUT_INVALID/u,
  );
  assert.throws(
    () =>
      copyToolbarWidgetsSnapshot(
        makeSnapshot([], {
          layout: {
            ...createEmptyToolbarLayoutZones(),
            top: [
              {
                children: [
                  {
                    instanceId: "layout-2",
                    projectId: "tabs",
                    type: "item",
                    widget: bookmarksLauncher,
                  },
                  {
                    instanceId: "layout-3",
                    projectId: "bookmarks",
                    type: "item",
                    widget: bookmarksLauncher,
                  },
                ],
                instanceId: "layout-1",
                kind: "center",
                type: "wrapper",
              },
            ],
          },
        }),
      ),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_LAYOUT_INVALID/u,
  );

  assert.throws(
    () => copyToolbarWidgetsSnapshot({ ...makeSnapshot([]), available: 1 }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_SNAPSHOT_INVALID/u,
  );
  assert.throws(
    () =>
      copyToolbarWidgetsSnapshot({
        ...makeSnapshot([]),
        layout: { top: [] },
      }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_LAYOUT_INVALID/u,
  );
  assert.throws(
    () =>
      copyToolbarWidgetsSnapshot({
        ...makeSnapshot([]),
        palette: [{ ...paletteEntry, token: "Bad Token!" }],
      }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_PALETTE_INVALID/u,
  );
  assert.throws(
    () =>
      copyToolbarWidgetsSnapshot({
        ...makeSnapshot([]),
        style: { ...createDefaultToolbarStyle(), accent: "blue" },
      }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_STYLE_INVALID/u,
  );
});

test("style partials validate every provided key", () => {
  assert.equal(createDefaultToolbarStyle().autoHideDelay, 300);
  assert.equal(createDefaultToolbarStyle().shortcutHintDuration, 600);
  assert.equal(createDefaultToolbarStyle().windowLeaveHideDelay, 800);
  assert.deepEqual(
    copyToolbarStylePartial({
      accent: "#3b82f6",
      autoHideDelay: 640,
      blur: 0,
      edgeTriggerSize: 20,
      shortcutHintDuration: 0,
      temporaryRevealDuration: 2_400,
      windowLeaveHideDelay: 1_600,
    }),
    {
      accent: "#3b82f6",
      autoHideDelay: 640,
      blur: 0,
      edgeTriggerSize: 20,
      shortcutHintDuration: 0,
      temporaryRevealDuration: 2_400,
      windowLeaveHideDelay: 1_600,
    },
  );
  assert.deepEqual(copyToolbarStylePartial({ accent: "#3B82F6", text: "" }), {
    accent: "#3b82f6",
    text: "",
  });
  assert.deepEqual(
    copyToolbarStylePartial({
      chromeBackground: "#141A23",
      motion: 0,
      saturation: 100,
      shadow: 0,
      surface: "#F7FAFC",
    }),
    {
      chromeBackground: "#141a23",
      motion: 0,
      saturation: 100,
      shadow: 0,
      surface: "#f7fafc",
    },
  );
  assert.throws(
    () => copyToolbarStylePartial({}),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_STYLE_INVALID/u,
  );
  assert.throws(
    () => copyToolbarStylePartial({ accent: "#GGGGGG" }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_STYLE_INVALID/u,
  );
  assert.throws(
    () => copyToolbarStylePartial({ blur: 200 }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_STYLE_INVALID/u,
  );
  assert.throws(
    () => copyToolbarStylePartial({ saturation: 90 }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_STYLE_INVALID/u,
  );
  assert.throws(
    () => copyToolbarStylePartial({ autoHideDelay: 99 }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_STYLE_INVALID/u,
  );
  assert.throws(
    () => copyToolbarStylePartial({ edgeTriggerSize: 25 }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_STYLE_INVALID/u,
  );
  assert.throws(
    () => copyToolbarStylePartial({ shortcutHintDuration: -1 }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_STYLE_INVALID/u,
  );
  assert.throws(
    () => copyToolbarStylePartial({ temporaryRevealDuration: 399 }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_STYLE_INVALID/u,
  );
  assert.throws(
    () => copyToolbarStylePartial({ windowLeaveHideDelay: 5_001 }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_STYLE_INVALID/u,
  );
  assert.throws(
    () => copyToolbarStylePartial({ sparkle: true }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_STYLE_INVALID/u,
  );
});

test("panel config stays closed, immutable, and keeps the legacy side migration hint", () => {
  const defaults = createDefaultShellPanelConfig();
  assert.deepEqual(defaults, {
    allowCompactWindow: false,
    bottomPanelEnabled: true,
    bottomProgressLight: "downloads",
    leftPanelEnabled: true,
    panelDodgeMode: "multiple-dynamic",
    rightPanelEnabled: true,
    sidePanelLayout: "tabs-left",
    topProgressLight: "loading",
  });

  const swapped = copyShellPanelConfigSnapshot({
    ...defaults,
    bottomPanelEnabled: false,
    bottomProgressLight: "loading",
    leftPanelEnabled: false,
    sidePanelLayout: "tabs-right",
    topProgressLight: "off",
  });
  assert.equal(swapped.sidePanelLayout, "tabs-right");
  assert.ok(Object.isFrozen(swapped));
  assert.equal(
    copyShellPanelConfigPartial({ panelDodgeMode: "single-reserved" })
      .panelDodgeMode,
    "single-reserved",
  );
  assert.throws(
    () => copyShellPanelConfigPartial({ panelDodgeMode: "overlap" }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_PANELS_INVALID/u,
  );
  assert.deepEqual(
    copyShellPanelConfigPartial({
      rightPanelEnabled: false,
      topProgressLight: "downloads",
    }),
    {
      rightPanelEnabled: false,
      topProgressLight: "downloads",
    },
  );
  assert.throws(
    () => copyShellPanelConfigPartial({ topProgressLight: "network" }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_PANELS_INVALID/u,
  );
  assert.throws(
    () => copyShellPanelConfigPartial({}),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_PANELS_INVALID/u,
  );
});

test("edit operations validate their shape before crossing the bridge", () => {
  for (const type of ["add", "move", "remove", "add-container"]) {
    assert.throws(
      () =>
        copyToolbarWidgetsEditOperation({
          type,
          index: 0,
          revision: 1,
          token: "palette-1",
          direction: "row",
          parentPath: [],
          zone: "top",
          fromIndex: 0,
          fromZone: "top",
          toIndex: 0,
          toZone: "left",
        }),
      /FENNEVIA_TOOLBAR_WIDGETS_STATE_EDIT_INVALID/u,
    );
  }
  copyToolbarWidgetsEditOperation({ revision: 1, type: "reset-layout" });
  copyToolbarWidgetsEditOperation({ revision: 1, type: "clean-layout" });
  assert.deepEqual(
    copyToolbarWidgetsEditOperation({
      location: { path: [5, 0], zone: "top" },
      revision: 1,
      style: "with-site-status",
      type: "set-node-style",
    }),
    {
      location: { path: [5, 0], zone: "top" },
      revision: 1,
      style: "with-site-status",
      type: "set-node-style",
    },
  );
  const add = copyToolbarWidgetsEditOperation({
    index: 0,
    parentPath: [1, 0],
    revision: 1,
    token: "palette-1",
    type: "add-node",
    zone: "top",
  });
  assert.ok(Object.isFrozen(add));
  assert.ok(Object.isFrozen(add.parentPath));
  assert.deepEqual(add.parentPath, [1, 0]);
  copyToolbarWidgetsEditOperation({
    from: { path: [0], zone: "top" },
    revision: 1,
    to: { index: 0, parentPath: [], zone: "left" },
    type: "move-node",
  });
  copyToolbarWidgetsEditOperation({
    location: { path: [0], zone: "left" },
    revision: 1,
    type: "remove-node",
  });
  copyToolbarWidgetsEditOperation({
    allow: true,
    revision: 1,
    type: "set-multiple-placements",
  });
  copyToolbarWidgetsEditOperation({
    direction: "row",
    location: { path: [0], zone: "left" },
    revision: 1,
    type: "set-container-direction",
  });
  assert.deepEqual(
    copyToolbarWidgetsEditOperation({
      location: { path: [0], zone: "left" },
      padding: "standard",
      revision: 1,
      type: "set-container-padding",
    }),
    {
      location: { path: [0], zone: "left" },
      padding: "standard",
      revision: 1,
      type: "set-container-padding",
    },
  );
  copyToolbarWidgetsEditOperation({
    style: { theme: "dark" },
    type: "set-style",
  });
  copyToolbarWidgetsEditOperation({ type: "reset-style" });
  copyToolbarWidgetsEditOperation({
    panels: { rightPanelEnabled: false },
    type: "set-panels",
  });
  copyToolbarWidgetsEditOperation({ type: "reset-panels" });

  assert.throws(
    () =>
      copyToolbarWidgetsEditOperation({
        panels: JSON.parse('{"constructor":"invalid"}'),
        type: "set-panels",
      }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_PANELS_INVALID/u,
  );
  assert.throws(
    () =>
      copyToolbarWidgetsEditOperation({
        location: { path: [5, 0], zone: "top" },
        revision: 1,
        style: "arbitrary-css",
        type: "set-node-style",
      }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_EDIT_INVALID/u,
  );
  assert.throws(
    () =>
      copyToolbarWidgetsEditOperation({
        location: { path: [0], zone: "top" },
        padding: "custom",
        revision: 1,
        type: "set-container-padding",
      }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_EDIT_INVALID/u,
  );
  assert.throws(
    () =>
      copyToolbarWidgetsEditOperation({
        style: JSON.parse('{"constructor":"invalid"}'),
        type: "set-style",
      }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_STYLE_INVALID/u,
  );

  assert.throws(
    () => copyToolbarWidgetsEditOperation(null),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_EDIT_INVALID/u,
  );
  assert.throws(
    () =>
      copyToolbarWidgetsEditOperation({
        index: 0,
        revision: 1,
        token: "Bad Token!",
        parentPath: [],
        type: "add-node",
        zone: "top",
      }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_EDIT_INVALID/u,
  );
  assert.throws(
    () =>
      copyToolbarWidgetsEditOperation({
        location: { path: [0], zone: "center" },
        revision: 1,
        type: "remove-node",
      }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_LAYOUT_PATH_INVALID/u,
  );
  assert.throws(
    () => copyToolbarWidgetsEditOperation({ type: "repaint" }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_EDIT_INVALID/u,
  );
});

test("state reducer applies only newer revisions", () => {
  const initial = createBrowserToolbarWidgetsState(emptySnapshot);
  assert.equal(initial.revision, 0);
  assert.throws(
    () => createBrowserToolbarWidgetsState(emptySnapshot, -1),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_REVISION_INVALID/u,
  );

  const next = reduceBrowserToolbarWidgetsState(initial, {
    revision: 2,
    snapshot: makeSnapshot([extensionWidget]),
    type: "snapshot",
  });
  assert.equal(next.revision, 2);
  assert.equal(next.snapshot.layout.top.length, 1);

  const stale = reduceBrowserToolbarWidgetsState(next, {
    revision: 1,
    snapshot: emptySnapshot,
    type: "snapshot",
  });
  assert.equal(stale, next);

  assert.throws(
    () =>
      reduceBrowserToolbarWidgetsState(next, {
        revision: 3,
        snapshot: emptySnapshot,
        type: "widgets",
      }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_EVENT_INVALID/u,
  );
  assert.throws(
    () =>
      reduceBrowserToolbarWidgetsState(next, {
        revision: 0,
        snapshot: emptySnapshot,
        type: "snapshot",
      }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_EVENT_INVALID/u,
  );
});

test("adapter validates the bridge contract before use", () => {
  assert.throws(
    () => createBrowserToolbarWidgetsStateAdapter(null),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_BRIDGE_INVALID/u,
  );
  assert.throws(
    () =>
      createBrowserToolbarWidgetsStateAdapter({
        invoke() {},
        snapshot() {},
        subscribe() {},
        subscribePopup() {},
      }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_BRIDGE_INVALID/u,
  );
  const { bridge } = createFakeBridge({
    subscribe() {
      return undefined;
    },
  });
  assert.throws(
    () => createBrowserToolbarWidgetsStateAdapter(bridge),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_SUBSCRIPTION_INVALID/u,
  );
});

test("adapter forwards snapshot events and popup notifications", () => {
  const fake = createFakeBridge();
  const adapter = createBrowserToolbarWidgetsStateAdapter(fake.bridge);
  const states = [];
  const popupStates = [];
  const unsubscribe = adapter.subscribe((state) => states.push(state));
  const unsubscribePopup = adapter.subscribePopup((open, handle) =>
    popupStates.push([open, handle]),
  );
  try {
    assert.equal(adapter.snapshot().revision, 0);
    assert.equal(adapter.snapshot().snapshot.available, false);

    for (const listener of fake.listeners) {
      listener({
        revision: 1,
        snapshot: makeSnapshot([extensionWidget]),
        type: "snapshot",
      });
    }
    assert.equal(states.length, 1);
    assert.equal(states[0].revision, 1);
    assert.equal(
      states[0].snapshot.layout.top[0].widget.label,
      "Test Extension",
    );

    for (const listener of fake.listeners) {
      listener({
        revision: 1,
        snapshot: emptySnapshot,
        type: "snapshot",
      });
    }
    assert.equal(states.length, 1);

    const { handle } = extensionWidget;
    for (const listener of fake.popupListeners) {
      listener({ handle, open: true, type: "widget-popup" });
      listener({ handle, open: false, type: "widget-popup" });
      for (const event of [
        { handle, open: "yes" },
        { handle: "", open: true },
        { handle: {}, open: false },
        { handle: "a".repeat(161), open: true },
      ]) {
        assert.throws(
          () => listener({ ...event, type: "widget-popup" }),
          /FENNEVIA_TOOLBAR_WIDGETS_STATE_EVENT_INVALID/u,
        );
      }
    }
    assert.deepEqual(popupStates, [
      [true, handle],
      [false, handle],
    ]);

    const status = adapter.status();
    assert.equal(status.disposed, false);
    assert.equal(status.subscriberCount, 1);
    assert.equal(status.popupSubscriberCount, 1);
    assert.equal(status.revision, 1);

    assert.equal(unsubscribe(), true);
    assert.equal(unsubscribe(), false);
    assert.equal(unsubscribePopup(), true);
    assert.equal(unsubscribePopup(), false);
  } finally {
    adapter.dispose();
  }
});

test("adapter invoke validates handle, host, and bridge result", async () => {
  const fake = createFakeBridge();
  const adapter = createBrowserToolbarWidgetsStateAdapter(fake.bridge);
  try {
    const host = { getBoundingClientRect() {} };
    const triggerEvent = { type: "click" };
    assert.equal(
      await adapter.invoke(
        "toolbar-widget-registry-1-handle-1",
        host,
        triggerEvent,
      ),
      true,
    );
    assert.deepEqual(fake.calls.at(-1), [
      "invoke",
      "toolbar-widget-registry-1-handle-1",
      host,
      triggerEvent,
    ]);

    await assert.rejects(
      adapter.invoke("", host),
      /FENNEVIA_TOOLBAR_WIDGETS_STATE_HANDLE_INVALID/u,
    );
    await assert.rejects(
      adapter.invoke("toolbar-widget-registry-1-handle-1", undefined),
      /FENNEVIA_TOOLBAR_WIDGETS_STATE_HOST_INVALID/u,
    );
  } finally {
    adapter.dispose();
  }

  const badResult = createFakeBridge({
    async invoke() {
      return "opened";
    },
  });
  const badAdapter = createBrowserToolbarWidgetsStateAdapter(badResult.bridge);
  try {
    await assert.rejects(
      badAdapter.invoke("toolbar-widget-registry-1-handle-1", {}),
      /FENNEVIA_TOOLBAR_WIDGETS_STATE_RESULT_INVALID/u,
    );
  } finally {
    badAdapter.dispose();
  }
});

test("settings transfer validates the bridge boundary and disposal", async () => {
  const unsupported = createBrowserToolbarWidgetsStateAdapter(
    createFakeBridge().bridge,
  );
  assert.deepEqual(
    await unsupported.transferSettings({ type: "export", title: "Export" }),
    { status: "unavailable" },
  );
  unsupported.dispose();
  await assert.rejects(
    unsupported.transferSettings({ type: "cancel" }),
    /STATE_DISPOSED/u,
  );
  let received;
  let response = { status: "exported", path: "private" };
  const fake = createFakeBridge({
    async transferSettings(request) {
      received = request;
      return response;
    },
  });
  const adapter = createBrowserToolbarWidgetsStateAdapter(fake.bridge);
  try {
    assert.deepEqual(
      await adapter.transferSettings({
        type: "export",
        title: "Export",
        path: "private",
      }),
      { status: "exported" },
    );
    assert.deepEqual(received, { type: "export", title: "Export" });
    response = {
      status: "ready",
      token: "invalid",
      widgetCount: 1,
      missingCount: 0,
    };
    await assert.rejects(
      adapter.transferSettings({ type: "prepare-import", title: "Import" }),
      /FENNEVIA_SETTINGS_TRANSFER/u,
    );
    await assert.rejects(
      adapter.transferSettings({ type: "arbitrary-operation" }),
      /FENNEVIA_SETTINGS_TRANSFER/u,
    );
  } finally {
    adapter.dispose();
  }
});

test("adapter dispose is deterministic and idempotent", async () => {
  const fake = createFakeBridge();
  const adapter = createBrowserToolbarWidgetsStateAdapter(fake.bridge);
  adapter.subscribe(() => {});
  adapter.subscribePopup(() => {});

  assert.equal(adapter.dispose(), true);
  assert.equal(adapter.dispose(), false);
  assert.equal(fake.listeners.size, 0);
  assert.equal(fake.popupListeners.size, 0);

  const status = adapter.status();
  assert.equal(status.disposed, true);
  assert.equal(status.subscriberCount, 0);
  assert.equal(status.popupSubscriberCount, 0);

  assert.throws(
    () => adapter.snapshot(),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_DISPOSED/u,
  );
  assert.throws(
    () => adapter.subscribe(() => {}),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_DISPOSED/u,
  );
  await assert.rejects(
    adapter.invoke("toolbar-widget-registry-1-handle-1", {}),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_DISPOSED/u,
  );
});

test("adapter rejects invalid listeners", () => {
  const fake = createFakeBridge();
  const adapter = createBrowserToolbarWidgetsStateAdapter(fake.bridge);
  try {
    assert.throws(
      () => adapter.subscribe("listener"),
      /FENNEVIA_TOOLBAR_WIDGETS_STATE_LISTENER_INVALID/u,
    );
    assert.throws(
      () => adapter.subscribePopup(null),
      /FENNEVIA_TOOLBAR_WIDGETS_STATE_LISTENER_INVALID/u,
    );
  } finally {
    adapter.dispose();
  }
});

test("adapter edit validates operations and bridge results", async () => {
  const fake = createFakeBridge();
  const adapter = createBrowserToolbarWidgetsStateAdapter(fake.bridge);
  try {
    assert.equal(
      await adapter.edit({
        index: 0,
        revision: 0,
        token: "palette-1",
        type: "add-node",
        parentPath: [],
        zone: "top",
      }),
      true,
    );
    const [name, operation] = fake.calls.at(-1);
    assert.equal(name, "edit");
    assert.equal(operation.type, "add-node");
    assert.equal(operation.token, "palette-1");
    assert.ok(Object.isFrozen(operation));

    await assert.rejects(
      adapter.edit({ type: "sparkle" }),
      /FENNEVIA_TOOLBAR_WIDGETS_STATE_EDIT_INVALID/u,
    );
    await assert.rejects(
      adapter.edit({ style: { accent: "red" }, type: "set-style" }),
      /FENNEVIA_TOOLBAR_WIDGETS_STATE_STYLE_INVALID/u,
    );
  } finally {
    adapter.dispose();
  }
  await assert.rejects(
    adapter.edit({ type: "reset-style" }),
    /FENNEVIA_TOOLBAR_WIDGETS_STATE_DISPOSED/u,
  );

  const badResult = createFakeBridge({
    async edit() {
      return "done";
    },
  });
  const badAdapter = createBrowserToolbarWidgetsStateAdapter(badResult.bridge);
  try {
    await assert.rejects(
      badAdapter.edit({ type: "reset-style" }),
      /FENNEVIA_TOOLBAR_WIDGETS_STATE_RESULT_INVALID/u,
    );
  } finally {
    badAdapter.dispose();
  }
});
