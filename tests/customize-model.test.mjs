import assert from "node:assert/strict";
import { test } from "bun:test";

import {
  copyCustomizeLayout,
  copyCustomizeLayoutEntry,
  customizeLayoutBounds,
  isCustomizeSpecialKind,
  isCustomizeWidgetId,
  parseCustomizeLayout,
  parseCustomizePanels,
  parseCustomizeStyle,
  serializeCustomizePanels,
  serializeCustomizeStyle,
} from "../src/firefox/customize-model.ts";
import {
  createDefaultShellPanelConfig,
  createDefaultToolbarStyle,
} from "../src/app/toolbar-widgets-state.ts";

const widgetEntry = Object.freeze({ id: "print-button", type: "widget" });
const springEntry = Object.freeze({ kind: "spring", type: "special" });
const fenneviaEntry = Object.freeze({ id: "show-bookmarks", type: "fennevia" });

test("entry guards accept only known shapes and bounded ids", () => {
  assert.equal(isCustomizeSpecialKind("spring"), true);
  assert.equal(isCustomizeSpecialKind("gap"), false);
  assert.equal(isCustomizeWidgetId("zoom-controls"), true);
  assert.equal(isCustomizeWidgetId("a".repeat(129)), false);
  assert.equal(isCustomizeWidgetId("bad id"), false);

  assert.deepEqual(copyCustomizeLayoutEntry(widgetEntry), widgetEntry);
  assert.deepEqual(copyCustomizeLayoutEntry(springEntry), springEntry);
  assert.deepEqual(copyCustomizeLayoutEntry(fenneviaEntry), fenneviaEntry);
  assert.throws(
    () => copyCustomizeLayoutEntry({ id: "bad id", type: "widget" }),
    /FENNEVIA_CUSTOMIZE_MODEL_ENTRY_INVALID/u,
  );
  assert.throws(
    () => copyCustomizeLayoutEntry({ id: "unknown", type: "fennevia" }),
    /FENNEVIA_CUSTOMIZE_MODEL_ENTRY_INVALID/u,
  );
  assert.throws(
    () => copyCustomizeLayoutEntry(null),
    /FENNEVIA_CUSTOMIZE_MODEL_ENTRY_INVALID/u,
  );
});

test("v1 preferences retain bounded entries and reject malformed payloads", () => {
  const layout = {
    version: 1,
    adopted: ["print-button"],
    zones: {
      bottom: [],
      left: [fenneviaEntry],
      right: [],
      top: [widgetEntry, springEntry],
    },
  };
  const serialized = JSON.stringify(layout);
  const parsed = parseCustomizeLayout(serialized);
  assert.deepEqual(parsed, layout);
  assert.ok(Object.isFrozen(parsed));
  assert.ok(Object.isFrozen(parsed.zones.top));

  assert.equal(parseCustomizeLayout(""), null);
  assert.equal(parseCustomizeLayout("{not json"), null);
  assert.equal(parseCustomizeLayout('{"version":2}'), null);
  assert.equal(
    parseCustomizeLayout(
      JSON.stringify({ adopted: [], version: 1, zones: { top: [] } }),
    ),
    null,
  );
  assert.equal(
    parseCustomizeLayout(`{"padding":"${"x".repeat(17000)}"}`),
    null,
  );

  assert.throws(
    () =>
      copyCustomizeLayout({
        adopted: ["bad id"],
        version: 1,
        zones: layout.zones,
      }),
    /FENNEVIA_CUSTOMIZE_MODEL_LAYOUT_INVALID/u,
  );
  assert.throws(
    () =>
      copyCustomizeLayout({
        adopted: [],
        version: 1,
        zones: {
          ...layout.zones,
          top: new Array(customizeLayoutBounds.zoneMaxEntries + 1).fill(
            springEntry,
          ),
        },
      }),
    /FENNEVIA_CUSTOMIZE_MODEL_LAYOUT_INVALID/u,
  );
});

test("style serialization round-trips with versioning and fails safe", () => {
  const style = Object.freeze({
    ...createDefaultToolbarStyle(),
    accent: "#3b82f6",
    autoHideDelay: 640,
    blur: 28,
    edgeTriggerSize: 20,
    shortcutHintDuration: 0,
    temporaryRevealDuration: 2_400,
    theme: "dark",
    windowLeaveHideDelay: 1_600,
  });
  const serialized = serializeCustomizeStyle(style);
  assert.ok(serialized.includes('"version":1'));
  assert.deepEqual(parseCustomizeStyle(serialized), style);

  assert.deepEqual(
    parseCustomizeStyle(
      JSON.stringify({
        accent: "#3b82f6",
        autoHideDelay: 640,
        blur: 28,
        edgeTriggerSize: 20,
        shortcutHintDuration: 0,
        temporaryRevealDuration: 2_400,
        theme: "dark",
        version: 1,
        windowLeaveHideDelay: 1_600,
      }),
    ),
    {
      ...createDefaultToolbarStyle(),
      accent: "#3b82f6",
      autoHideDelay: 640,
      blur: 28,
      edgeTriggerSize: 20,
      shortcutHintDuration: 0,
      temporaryRevealDuration: 2_400,
      theme: "dark",
      windowLeaveHideDelay: 1_600,
    },
  );

  const previousStyle = parseCustomizeStyle(
    JSON.stringify({ accent: "#3b82f6", blur: 28, theme: "dark", version: 1 }),
  );
  assert.equal(
    previousStyle?.autoHideDelay,
    createDefaultToolbarStyle().autoHideDelay,
  );
  assert.equal(
    previousStyle?.edgeTriggerSize,
    createDefaultToolbarStyle().edgeTriggerSize,
  );
  assert.equal(
    previousStyle?.shortcutHintDuration,
    createDefaultToolbarStyle().shortcutHintDuration,
  );
  assert.equal(
    previousStyle?.temporaryRevealDuration,
    createDefaultToolbarStyle().temporaryRevealDuration,
  );
  assert.equal(
    previousStyle?.windowLeaveHideDelay,
    createDefaultToolbarStyle().windowLeaveHideDelay,
  );

  assert.equal(parseCustomizeStyle(""), null);
  assert.equal(parseCustomizeStyle("{not json"), null);
  assert.equal(parseCustomizeStyle('{"version":2}'), null);
  assert.equal(
    parseCustomizeStyle(JSON.stringify({ accent: "red", version: 1 })),
    null,
  );
  assert.equal(
    parseCustomizeStyle(JSON.stringify({ blur: 999, version: 1 })),
    null,
  );
  assert.equal(
    parseCustomizeStyle(JSON.stringify({ saturation: 90, version: 1 })),
    null,
  );
  assert.equal(
    parseCustomizeStyle(JSON.stringify({ autoHideDelay: 99, version: 1 })),
    null,
  );
  assert.equal(
    parseCustomizeStyle(JSON.stringify({ edgeTriggerSize: 25, version: 1 })),
    null,
  );
  assert.equal(
    parseCustomizeStyle(
      JSON.stringify({ shortcutHintDuration: 10_001, version: 1 }),
    ),
    null,
  );
  assert.equal(
    parseCustomizeStyle(
      JSON.stringify({ temporaryRevealDuration: 399, version: 1 }),
    ),
    null,
  );
  assert.equal(
    parseCustomizeStyle(
      JSON.stringify({ windowLeaveHideDelay: 5_001, version: 1 }),
    ),
    null,
  );
});

test("panel serialization is versioned, bounded, and fails safe", () => {
  const panels = Object.freeze({
    ...createDefaultShellPanelConfig(),
    bottomPanelEnabled: false,
    bottomProgressLight: "loading",
    leftPanelEnabled: false,
    sidePanelLayout: "tabs-right",
    topProgressLight: "off",
  });
  const serialized = serializeCustomizePanels(panels);
  assert.ok(serialized.includes('"version":3'));
  assert.deepEqual(parseCustomizePanels(serialized), panels);
  assert.ok(Object.isFrozen(parseCustomizePanels(serialized)));

  assert.equal(parseCustomizePanels(""), null);
  assert.equal(parseCustomizePanels("{not json"), null);
  assert.equal(parseCustomizePanels('{"version":4}'), null);
  assert.equal(
    parseCustomizePanels(
      JSON.stringify({ ...panels, unexpected: true, version: 3 }),
    ),
    null,
  );
  assert.equal(
    parseCustomizePanels(
      JSON.stringify({ ...panels, topProgressLight: "network", version: 3 }),
    ),
    null,
  );
  assert.equal(
    parseCustomizePanels(
      JSON.stringify({ ...panels, panelDodgeMode: "overlap", version: 3 }),
    ),
    null,
  );

  const migrated = parseCustomizePanels(
    JSON.stringify({
      bottomDownloadsEnabled: false,
      bottomProgressLight: "downloads",
      sidePanelLayout: "tabs-right",
      topProgressLight: "loading",
      version: 1,
    }),
  );
  assert.deepEqual(migrated, {
    allowCompactWindow: false,
    bottomPanelEnabled: false,
    bottomProgressLight: "downloads",
    leftPanelEnabled: true,
    panelDodgeMode: "multiple-dynamic",
    rightPanelEnabled: true,
    sidePanelLayout: "tabs-right",
    topProgressLight: "loading",
  });

  const migratedV2 = parseCustomizePanels(
    JSON.stringify({
      allowCompactWindow: false,
      bottomPanelEnabled: true,
      bottomProgressLight: "downloads",
      leftPanelEnabled: true,
      rightPanelEnabled: true,
      sidePanelLayout: "tabs-left",
      topProgressLight: "loading",
      version: 2,
    }),
  );
  assert.equal(migratedV2?.panelDodgeMode, "multiple-dynamic");

  assert.equal(
    parseCustomizePanels(
      JSON.stringify({
        allowCompactWindow: true,
        bottomDownloadsEnabled: true,
        bottomProgressLight: "downloads",
        sidePanelLayout: "tabs-left",
        topProgressLight: "loading",
        version: 1,
      }),
    )?.allowCompactWindow,
    true,
  );
});
