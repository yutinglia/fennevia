import assert from "node:assert/strict";
import { mkdtemp, rm, rmdir } from "node:fs/promises";
import path from "node:path";
import { test } from "bun:test";
import { pathToFileURL } from "node:url";

import { svelte } from "@sveltejs/vite-plugin-svelte";
import { build } from "vite";

import {
  createDefaultShellPanelConfig,
  createDefaultToolbarStyle,
  createUnavailableToolbarWidgetsSnapshot,
  toolbarStyleBounds,
} from "../src/app/toolbar-widgets-state.ts";

async function loadComponents() {
  // Compile the production widget tree for server rendering without starting a dev server.
  const outDir = await mkdtemp(path.resolve("node_modules/.fennevia-widget-"));
  const entry = path.join(outDir, "widget.mjs");
  try {
    await build({
      configFile: false,
      logLevel: "error",
      publicDir: false,
      plugins: [svelte()],
      build: {
        ssr: "tests/support/frontend-components.mjs",
        outDir,
        emptyOutDir: false,
        rolldownOptions: { output: { entryFileNames: "widget.mjs" } },
      },
    });
    return await import(pathToFileURL(entry).href);
  } finally {
    await rm(entry, { force: true });
    await rmdir(outDir);
  }
}

const ui = await loadComponents();
const snapshot = {
  ...createUnavailableToolbarWidgetsSnapshot(),
  available: true,
  canEdit: true,
};

/** @param {string} name @param {Record<string, unknown>} props */
function view(name, props) {
  return /** @type {string} */ (
    ui.render(ui[name], { props: { localeId: "en", ...props } }).body
  );
}

/** @param {string} html @param {string} marker */
function tag(html, marker) {
  const start = html.indexOf(marker);
  assert.ok(start >= 0, marker);
  return html.slice(html.lastIndexOf("<", start), html.indexOf(">", start) + 1);
}

/** @param {string} html @param {string} url */
function checkMask(html, url) {
  assert.match(html, /aria-hidden="true"/u);
  const style = html
    .match(/style="([^"]+)"/u)?.[1]
    .replaceAll("&quot;", '"')
    .split(/;\s*/u);
  for (const key of ["mask-image", "-webkit-mask-image"]) {
    assert.ok(style?.includes(`${key}: url("${url}")`), url);
  }
}

test("the composable widget renderer uses the correct controls, icons and native handoffs", () => {
  /** @param {string} id */
  const widget = (
    id,
    { widgetStyle = "", customizeOpen = false, bookmarksEdge = "" } = {},
  ) =>
    view("ProjectWidget", {
      browserTools: {
        snapshot: () => ({
          applicationMenu: true,
          extensions: true,
          settings: true,
          siteInformation: true,
          protections: true,
        }),
      },
      canEdit: true,
      bookmarksEdge: bookmarksEdge || undefined,
      customizeOpen,
      downloads: { snapshot: () => ({ activeCount: 0 }) },
      id,
      widgetStyle,
    });

  for (const [id, icon] of [
    ["back", "back"],
    ["forward", "forward"],
    ["home", "home"],
    ["reload-stop", "reload"],
    ["customize-shell", "customize"],
    ["extensions", "extensions"],
    ["application-menu", "menu"],
    ["settings", "settings"],
  ]) {
    const html = widget(id);
    assert.ok(html.includes(`data-fennevia-firefox-icon="${icon}"`), id);
    assert.match(html, /<button [^>]*aria-label="[^"]+"/u);
  }
  assert.match(widget("application-menu"), /aria-haspopup="menu"/u);
  assert.match(widget("home"), /data-fennevia-action="home"/u);
  assert.doesNotMatch(widget("home"), / disabled=/u);
  assert.match(widget("home", { customizeOpen: true }), / disabled=/u);
  assert.match(widget("show-bookmarks"), / disabled=/u);
  assert.doesNotMatch(
    widget("show-bookmarks", { bookmarksEdge: "bottom" }),
    / disabled=/u,
  );
  const launcher = widget("address-launcher", {
    widgetStyle: "with-site-status",
  });
  assert.match(
    launcher,
    /data-fennevia-trust-status=[\s\S]*data-fennevia-address-launcher=/u,
  );
  assert.match(launcher, /class="fennevia-layout-address"/u);
  assert.match(launcher, /data-fennevia-widget-style="with-site-status"/u);
  assert.match(launcher, /aria-controls="fennevia-address-popup"/u);
  assert.doesNotMatch(
    launcher,
    /<input|data-fennevia-(?:connection|protection)-status/u,
  );
  assert.doesNotMatch(
    widget("address-launcher", { widgetStyle: "address-only" }),
    /data-fennevia-trust-status/u,
  );
});

test("a nested tab widget links its keyboard selector to the matching inspector", () => {
  const tabs = {
    type: "item",
    instanceId: "layout-3",
    projectId: "tabs",
    style: "with-new-tab",
    widget: { kind: "project", label: "Tabs" },
  };
  const wrapper = {
    type: "wrapper",
    kind: "expanded",
    instanceId: "layout-2",
    children: [tabs],
  };
  const row = {
    type: "container",
    instanceId: "layout-1",
    direction: "row",
    padding: "standard",
    children: [wrapper],
  };
  const layout = { ...snapshot.layout, top: [row] };
  const props = {
    state: { revision: 0, snapshot: { ...snapshot, layout } },
    edge: "top",
    customizeOpen: true,
    selectedInstanceId: tabs.instanceId,
  };
  const html = view("ComposableLayout", props);
  assert.match(
    tag(html, 'data-fennevia-layout-base="row"'),
    /fennevia-layout-container--padded/u,
  );
  assert.match(
    tag(html, 'data-fennevia-layout-instance="layout-1"'),
    /draggable="false"/u,
  );
  assert.match(html, /data-fennevia-layout-wrapper="expanded"/u);
  assert.match(html, /data-fennevia-layout-structure-label=/u);
  assert.equal(
    html.match(/data-fennevia-layout-keyboard-selector=/gu)?.length,
    2,
  );
  const node = tag(html, 'data-fennevia-layout-instance="layout-3"');
  assert.match(node, /data-fennevia-layout-selected="true"/u);
  assert.match(node, /data-fennevia-layout-path="0\.0\.0"/u);
  assert.match(node, /draggable="true"/u);
  assert.match(node, /tabindex="-1"/u);
  assert.match(tag(html, "data-fennevia-layout-node-content="), / inert=/u);
  const selector = tag(
    html,
    'aria-controls="fennevia-widget-inspector-layout-3"',
  );
  assert.match(selector, /aria-expanded="true"/u);
  assert.match(selector, /aria-label="Configure Tabs\./u);
  assert.match(html, /data-fennevia-feature-widget="tabs"/u);
  assert.match(
    tag(html, "data-fennevia-tab-list="),
    /aria-orientation="horizontal"/u,
  );
  assert.match(html, /data-fennevia-action="new-tab"/u);
  assert.doesNotMatch(
    html,
    /fennevia-layout-node__(?:controls|style-editor)|data-fennevia-layout-style-select/u,
  );

  const inspector = view("WidgetInspector", props);
  assert.match(inspector, /data-fennevia-widget-inspector=""/u);
  assert.match(
    tag(inspector, 'id="fennevia-widget-inspector-layout-3"'),
    /role="dialog"/u,
  );
  assert.match(inspector, /data-fennevia-widget-config-style=/u);
  assert.match(tag(inspector, 'value="with-new-tab"'), /selected=/u);
  assert.doesNotMatch(
    inspector,
    /data-fennevia-layout-keyboard-selector|data-fennevia-widget-config-padding/u,
  );
  assert.match(
    tag(inspector, 'data-fennevia-widget-config-action="move-before"'),
    /disabled=/u,
  );
  assert.doesNotMatch(
    tag(inspector, 'data-fennevia-widget-config-action="move-out"'),
    /disabled=/u,
  );
  const container = view("WidgetInspector", {
    ...props,
    selectedInstanceId: row.instanceId,
  });
  assert.match(container, /data-fennevia-widget-config-padding=/u);
  assert.match(tag(container, 'value="standard"'), /selected=/u);
  assert.doesNotMatch(container, /data-fennevia-widget-config-style/u);

  const normal = view("ComposableLayout", { ...props, customizeOpen: false });
  assert.doesNotMatch(
    normal,
    /data-fennevia-layout-keyboard-selector| inert=/u,
  );
  const vertical = view("ProjectWidget", {
    id: "tabs",
    direction: "column",
    widgetStyle: "tabs-only",
  });
  assert.match(
    tag(vertical, "data-fennevia-tab-list="),
    /aria-orientation="vertical"/u,
  );
  assert.doesNotMatch(vertical, /data-fennevia-action="new-tab"/u);
});

test("empty panel targets are editable only in Customize and separators preserve drag regions", () => {
  const separator = {
    type: "item",
    instanceId: "layout-1",
    widget: { kind: "separator", parts: [] },
  };
  const state = {
    revision: 0,
    snapshot: {
      ...snapshot,
      layout: { ...snapshot.layout, top: [separator], right: [] },
    },
  };
  const props = { state, edge: "right", customizeOpen: true };
  assert.match(
    view("ComposableLayout", props),
    /data-fennevia-empty-panel-drop-target=/u,
  );
  assert.doesNotMatch(
    view("ComposableLayout", { ...props, customizeOpen: false }),
    /data-fennevia-empty-panel-drop-target=/u,
  );
  const html = view("ComposableLayout", { ...props, edge: "top" });
  assert.match(
    tag(html, 'data-fennevia-layout-special-kind="separator"'),
    /fennevia-layout-node--special/u,
  );
  const glyph = tag(html, 'data-fennevia-layout-special="separator"');
  assert.match(glyph, /aria-hidden="true"/u);
  assert.match(glyph, /data-fennevia-window-drag-region=/u);
});

test("compound controls include live values in the accessible name and disable commands while editing", () => {
  const part = {
    handle: "part-1",
    kind: "built-in",
    label: "Reset zoom",
    tooltip: "Reset zoom",
    valueText: "125%",
    disabled: false,
  };
  const widget = { kind: "built-in", label: "Zoom", parts: [part] };
  const html = view("FirefoxToolbarWidget", { widget });
  const button = tag(html, 'data-fennevia-browser-tool="toolbar-widget-part"');
  assert.match(button, /aria-label="125%, Reset zoom"/u);
  assert.doesNotMatch(button, / disabled=/u);
  assert.match(html, /fennevia-toolbar-widgets__compound-value">125%/u);
  const editing = view("FirefoxToolbarWidget", { widget, customizeOpen: true });
  assert.match(tag(editing, "<button"), / disabled=/u);
});

test("toolbar glyphs mask native assets and limit image sources to extension actions", () => {
  /** @param {string} kind @param {string} iconUrl */
  const renderWidget = (kind, iconUrl) =>
    view("FirefoxToolbarWidget", {
      widget: {
        kind,
        iconUrl,
        icon: "home",
        handle: "item-1",
        label: "Home",
        tooltip: "Home",
        parts: [],
      },
    });
  const nativeUrl = "chrome://browser/skin/home.svg";
  const native = renderWidget("built-in", nativeUrl);
  assert.doesNotMatch(native, /<img\b/u);
  checkMask(tag(native, "fennevia-toolbar-widgets__native-icon"), nativeUrl);
  const extensionUrl = "moz-extension://example/icon.svg";
  const image = tag(renderWidget("extension-action", extensionUrl), "<img");
  assert.ok(image.includes(`src="${extensionUrl}"`));
  assert.match(image, /alt=""/u);
  assert.doesNotMatch(
    renderWidget("built-in", extensionUrl),
    /moz-extension:/u,
  );
  assert.doesNotMatch(
    renderWidget("extension-action", "https://example.invalid/icon.svg"),
    /https:/u,
  );
});

test("download rows pair status icons with localized progress and failure labels", () => {
  const items = [
    { id: "item-1", state: "paused", progressPercent: 52 },
    { id: "item-2", state: "failed", progressPercent: null },
  ];
  const downloads = {
    snapshot: () => ({ phase: "ready", activeCount: 0, pausedCount: 1, items }),
  };
  const html = view("ProjectWidget", { id: "downloads-status", downloads });
  assert.match(html, /data-fennevia-firefox-icon="download"/u);
  assert.match(
    tag(html, 'data-fennevia-download-state="paused"'),
    /aria-label="Download 1: Paused, 52%"/u,
  );
  assert.match(html, /data-fennevia-icon="pause"/u);
  assert.match(
    tag(html, 'data-fennevia-download-state="failed"'),
    /aria-label="Download 2: Failed"/u,
  );
  assert.match(html, /data-fennevia-firefox-icon="error"/u);
});

test("Customize groups companions and exposes only the recovery action for oversized layouts", () => {
  const bookmarks = {
    featureGroup: "bookmarks",
    icon: "bookmark",
    iconUrl: "",
    kind: "feature",
    label: "Bookmarks",
    token: "palette-1",
  };
  const show = {
    ...bookmarks,
    kind: "feature-companion",
    label: "Show bookmarks panel",
    token: "palette-2",
  };
  const state = {
    revision: 0,
    snapshot: { ...snapshot, palette: [show, bookmarks] },
  };
  const html = view("CustomizePanel", { state });
  assert.match(
    tag(html, "data-fennevia-customize-search="),
    /aria-label="Search widgets"/u,
  );
  assert.match(
    tag(html, 'data-fennevia-customize-category="all"'),
    /aria-pressed="true"/u,
  );
  assert.match(html, /data-fennevia-firefox-icon="close"/u);
  assert.equal(
    html.match(/data-fennevia-customize-group-layout="feature-pair"/gu)?.length,
    2,
  );
  assert.match(
    tag(html, 'data-fennevia-customize-kind="feature-companion"'),
    /grid-item--feature-companion/u,
  );
  assert.match(
    tag(html, 'data-fennevia-customize-add="palette-2"'),
    /aria-label="Add Show bookmarks panel to the top panel"/u,
  );
  assert.match(
    tag(html, "data-fennevia-customize-reset-layout="),
    /disabled=/u,
  );

  const locked = {
    ...state,
    snapshot: { ...state.snapshot, layoutState: "reset-required" },
  };
  for (const [localeId, notice] of [
    ["en", "saved layout is too large"],
    ["zh-Hant", "已儲存的舊版面"],
  ]) {
    const recovery = view("CustomizePanel", { state: locked, localeId });
    assert.match(recovery, /role="status"/u);
    assert.ok(recovery.includes(notice));
    assert.doesNotMatch(recovery, /data-fennevia-customize-(?:search|add)=/u);
    assert.doesNotMatch(
      tag(recovery, "data-fennevia-customize-reset-layout="),
      /disabled=/u,
    );
  }
});

test("the Guide tab has one keyboard stop and its diagrams have accessible labels", () => {
  for (const [localeId, label] of [
    ["en", "Guide"],
    ["zh-Hant", "指南"],
  ]) {
    const tabs = view("CustomizeTabList", { selected: "guide", localeId });
    const guide = tag(tabs, 'data-fennevia-customize-tab="guide"');
    assert.match(guide, /aria-controls="fennevia-customize-tabpanel-guide"/u);
    assert.match(guide, /aria-selected="true"/u);
    assert.match(guide, /tabindex="0"/u);
    assert.equal(tabs.match(/tabindex="0"/gu)?.length, 1);
    assert.ok(tabs.includes(guide + label));
  }
  const guide = view("CustomizeGuideSection", {});
  assert.match(guide, /Main features and their companions/u);
  assert.match(guide, /What each layout widget does/u);
  assert.match(guide, /data-fennevia-guide-expanded=/u);
  const diagrams = guide.match(/<[^>]+role="img"[^>]*>/gu) ?? [];
  assert.equal(diagrams.length, 3);
  for (const diagram of diagrams) assert.match(diagram, /aria-label="[^"]+"/u);
});

test("panel settings reflect progress defaults, enabled edges and layout locks", () => {
  const panels = {
    ...createDefaultShellPanelConfig(),
    leftPanelEnabled: false,
    allowCompactWindow: true,
    panelDodgeMode: "single-reserved",
  };
  const html = view("CustomizePanelsSection", {
    panels,
    allowMultiplePlacements: true,
    layoutLocked: true,
  });
  assert.doesNotMatch(html, /value="tabs-(?:left|right)"/u);
  assert.match(html, /data-fennevia-customize-panel-dodge=/u);
  for (const mode of [
    "single-dynamic",
    "single-reserved",
    "multiple-dynamic",
    "multiple-reserved",
  ]) {
    assert.equal(
      tag(html, `value="${mode}"`).includes("selected="),
      mode === panels.panelDodgeMode,
    );
  }
  for (const [edge, selected] of [
    ["top", "loading"],
    ["bottom", "downloads"],
  ]) {
    const select = html
      .split(`data-fennevia-customize-${edge}-light=`)[1]
      ?.split("</select>")[0];
    assert.ok(select, edge);
    for (const source of ["loading", "downloads", "off"]) {
      assert.equal(
        tag(select, `value="${source}"`).includes("selected="),
        source === selected,
      );
    }
  }
  assert.doesNotMatch(
    tag(html, "data-fennevia-customize-left-panel="),
    /checked=/u,
  );
  for (const setting of [
    "right-panel",
    "bottom-panel",
    "multiple-placements",
    "compact-window",
  ]) {
    assert.match(tag(html, `data-fennevia-customize-${setting}=`), /checked=/u);
  }
  for (const setting of ["multiple-placements", "clean-layout"]) {
    assert.match(
      tag(html, `data-fennevia-customize-${setting}=`),
      /disabled=/u,
    );
  }
});

test("interaction ranges expose the default values, bounds, labels and help text", () => {
  // Saved values are applied by a client-side effect after this initial render.
  const style = createDefaultToolbarStyle();
  const html = view("CustomizeInteractionSection", { style });
  for (const key of /** @type {const} */ ([
    "autoHideDelay",
    "windowLeaveHideDelay",
    "temporaryRevealDuration",
    "shortcutHintDuration",
    "edgeTriggerSize",
  ])) {
    const id = `fennevia-customize-${key.replace(/[A-Z]/gu, (c) => "-" + c.toLowerCase())}`;
    const input = tag(html, `data-${id}=`);
    const { min, max } = toolbarStyleBounds[key];
    for (const attr of [
      `id="${id}"`,
      `aria-describedby="${id}-help"`,
      `min="${min}"`,
      `max="${max}"`,
      `value="${style[key]}"`,
      'type="range"',
    ]) {
      assert.ok(input.includes(attr), attr);
    }
    assert.match(tag(html, `for="${id}"`), /^<label /u);
    assert.match(tag(html, `id="${id}-help"`), /^<small /u);
  }
});

test("a group header keeps one drag target and exposes only available actions", () => {
  const group = {
    id: "opaque-group-handle",
    canEdit: true,
    canToggle: true,
    collapsed: true,
    color: "blue",
  };
  const props = {
    count: 2,
    group,
    label: "Research",
    tabs: [{ title: "First tab" }, { title: "Second tab" }],
  };
  const html = view("TabGroupHeader", props);
  const toggle = tag(html, 'data-fennevia-action="toggle-tab-group"');
  const preview = tag(html, 'data-fennevia-action="preview-tab-group"');
  assert.equal(html.match(/data-fennevia-tab-group=/gu)?.length, 1);
  assert.match(toggle, /data-fennevia-tab-group=/u);
  assert.match(toggle, /aria-keyshortcuts="Shift\+F10 ContextMenu"/u);
  assert.match(toggle, /aria-expanded="false"/u);
  assert.match(preview, /aria-label="Preview tabs in Research \(2\)"/u);
  assert.match(preview, /aria-expanded="false"/u);
  assert.doesNotMatch(html, /opaque-group-handle|First tab|preview-group-tab/u);

  const drag = view("TabGroupHeader", {
    ...props,
    dragActive: true,
    dropTarget: true,
  });
  assert.match(
    tag(drag, 'data-fennevia-action="toggle-tab-group"'),
    /data-fennevia-group-drop-target="true"/u,
  );
  assert.match(
    tag(drag, 'data-fennevia-action="preview-tab-group"'),
    /disabled/u,
  );
  const expanded = view("TabGroupHeader", {
    ...props,
    group: { ...group, collapsed: false, canEdit: false },
  });
  assert.match(expanded, /aria-expanded="true"/u);
  assert.doesNotMatch(
    expanded,
    /aria-keyshortcuts|preview-tab-group|Shift\+F10/u,
  );
  const unavailable = view("TabGroupHeader", {
    ...props,
    group: { ...group, canToggle: false, canEdit: false },
  });
  assert.match(unavailable, /Research/u);
  assert.doesNotMatch(unavailable, /<button/u);
});

test("group preview offers ordered, localized member buttons without native IDs or URLs", () => {
  const html = view("TabGroupPreview", {
    label: "預覽分頁",
    localeId: "zh-Hant",
    tabs: [
      { id: "first-id", selected: true, title: "A < B" },
      {
        id: "second-id",
        split: { side: 1 },
        title: "",
        faviconUrl: "page-icon:fixture",
      },
    ],
  });
  assert.equal(
    html.match(/data-fennevia-action="preview-group-tab"/gu)?.length,
    2,
  );
  assert.match(html, /aria-current="page"[\s\S]*A &lt; B[\s\S]*未命名分頁/u);
  assert.match(html, /data-fennevia-firefox-icon="split-view"/u);
  assert.doesNotMatch(
    html,
    /first-id|second-id|page-icon:|data-fennevia-tab-(?:group|item)=/u,
  );
});

test("page actions follow native availability and keep the address overlay XHTML-only", () => {
  const empty = view("PageActions", { coverage: {} });
  assert.doesNotMatch(empty, /<button|role="group"/u);
  const quickActions = [
    "bookmark",
    "search-tabs",
    "copy-clean-link",
    "split-view",
  ];
  const html = view("PageActions", {
    coverage: { quickActions, bookmarked: false },
  });
  assert.doesNotMatch(html, /<(?:svg|path|input|img)\b/iu);
  assert.equal(html.match(/<button /gu)?.length, 4);
  for (const action of quickActions) {
    const button = tag(html, `data-fennevia-page-action="${action}"`);
    assert.match(button, /aria-label="[^"]+"/u);
    assert.doesNotMatch(button, /disabled/u);
  }
  assert.match(html, /Bookmark this page/u);
  assert.match(html, /bookmark-hollow\.svg/u);
  const selected = view("PageActions", {
    coverage: { quickActions: ["bookmark"], bookmarked: true },
    disabled: true,
    localeId: "zh-Hant",
  });
  assert.match(selected, /編輯此書籤/u);
  assert.match(selected, /bookmark\.svg/u);
  assert.match(
    tag(selected, 'data-fennevia-page-action="bookmark"'),
    /disabled/u,
  );
  assert.doesNotMatch(selected, /copy-clean-link|search-tabs|split-view/u);
});

test("Firefox icons use only the expected local assets as decorative masks", () => {
  const { firefoxIconUrls, trustIconUrls } = ui;
  const nativeFirefoxIconUrls = [
    "chrome://browser/skin/fxa/avatar-empty.svg",
    "chrome://global/skin/icons/arrow-down.svg",
    "chrome://global/skin/icons/arrow-right.svg",
    "chrome://browser/skin/back.svg",
    "chrome://browser/skin/bookmark-hollow.svg",
    "chrome://browser/skin/bookmark.svg",
    "chrome://browser/skin/bookmark-star-on-tray.svg",
    "chrome://browser/skin/customize.svg",
    "chrome://global/skin/icons/developer.svg",
    "chrome://browser/skin/downloads/downloads.svg",
    "chrome://global/skin/icons/edit.svg",
    "chrome://browser/skin/firefox-view.svg",
    "chrome://browser/skin/forward.svg",
    "chrome://browser/skin/fullscreen.svg",
    "chrome://browser/skin/history.svg",
    "chrome://browser/skin/home.svg",
    "chrome://browser/skin/library.svg",
    "chrome://browser/skin/menu.svg",
    "chrome://browser/skin/notification-icons/camera.svg",
    "chrome://browser/skin/notification-icons/microphone.svg",
    "chrome://browser/skin/notification-icons/screen.svg",
    "chrome://browser/skin/privateBrowsing.svg",
    "chrome://global/skin/icons/print.svg",
    "chrome://browser/skin/pin.svg",
    "chrome://browser/skin/screenshot.svg",
    "chrome://browser/skin/search-tabs.svg",
    "chrome://browser/skin/split-view-left-16.svg",
    "chrome://browser/skin/sidebar-collapsed.svg",
    "chrome://browser/skin/tabbrowser/crashed.svg",
    "chrome://browser/skin/tabbrowser/tab-audio-blocked-circle-12.svg",
    "chrome://browser/skin/tabbrowser/tab-audio-muted-small.svg",
    "chrome://browser/skin/tabbrowser/tab-audio-playing-small.svg",
    "chrome://global/skin/icons/check.svg",
    "chrome://global/skin/icons/close.svg",
    "chrome://global/skin/icons/defaultFavicon.svg",
    "chrome://global/skin/icons/error.svg",
    "chrome://global/skin/icons/loading.svg",
    "chrome://global/skin/icons/link.svg",
    "chrome://global/skin/icons/open-in-new.svg",
    "chrome://global/skin/icons/plus.svg",
    "chrome://global/skin/icons/reload.svg",
    "chrome://global/skin/icons/search-glass.svg",
    "chrome://global/skin/icons/settings.svg",
    "chrome://global/skin/media/picture-in-picture-closed.svg",
    "chrome://mozapps/skin/extensions/extension.svg",
    "chrome://browser/skin/translations.svg",
    "chrome://browser/skin/window.svg",
    "resource://content-accessible/close-12.svg",
  ];
  assert.deepEqual(
    [...new Set(Object.values(firefoxIconUrls))].sort(),
    nativeFirefoxIconUrls.sort(),
  );
  assert.deepEqual(Object.keys(trustIconUrls).sort(), [
    "active",
    "disabled",
    "insecure",
    "warning",
  ]);
  for (const [state, url] of Object.entries(trustIconUrls)) {
    assert.equal(url, `chrome://browser/skin/trust-icon-${state}.svg`);
    checkMask(view("FirefoxTrustIcon", { state }), url);
  }

  for (const [name, url] of Object.entries(firefoxIconUrls)) {
    assert.ok(typeof url === "string");
    checkMask(view("FirefoxIcon", { name }), url);
  }
});
