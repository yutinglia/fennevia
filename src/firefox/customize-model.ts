import {
  copyToolbarStyleSnapshot,
  copyShellPanelConfigSnapshot,
  createDefaultShellPanelConfig,
  createDefaultToolbarStyle,
  toolbarZoneNames,
  type ToolbarStyleSnapshot,
  type ShellPanelConfigSnapshot,
  type ToolbarZoneName,
} from "../app/toolbar-widgets-state.ts";

export const customizeSpecialKinds = Object.freeze([
  "separator",
  "spacer",
  "spring",
] as const);

export type CustomizeSpecialKind = (typeof customizeSpecialKinds)[number];

const customizeSpecialKindSet = new Set<CustomizeSpecialKind>(
  customizeSpecialKinds,
);

// Only the version-1 reader understands the former flat action kind.
type LegacyAction = "show-bookmarks" | "show-downloads" | "show-translate";

export type CustomizeLayoutEntry =
  | Readonly<{ id: string; type: "widget" }>
  | Readonly<{ kind: CustomizeSpecialKind; type: "special" }>
  | Readonly<{ id: LegacyAction; type: "fennevia" }>;

export type CustomizeLayoutZones = Readonly<
  Record<ToolbarZoneName, readonly CustomizeLayoutEntry[]>
>;

export type CustomizeLayout = Readonly<{
  adopted: readonly string[];
  version: 1;
  zones: CustomizeLayoutZones;
}>;

export type CustomizeStyle = ToolbarStyleSnapshot;
export type CustomizePanels = ShellPanelConfigSnapshot;

export const customizeLayoutBounds = Object.freeze({
  adoptedMaxEntries: 64,
  serializedMaxLength: 16384,
  widgetIdMaxLength: 128,
  zoneMaxEntries: 48,
});

const WIDGET_ID_PATTERN = /^[A-Za-z0-9_.-]{1,128}$/u;

function createModelError(code: string): Error {
  const error = new Error(code);
  error.name = "FenneviaCustomizeModelError";
  Object.defineProperties(error, {
    fenneviaCode: { enumerable: false, value: code },
    fenneviaPhase: { enumerable: false, value: "customize-model" },
  });
  return error;
}

export function isCustomizeSpecialKind(
  candidate: unknown,
): candidate is CustomizeSpecialKind {
  return (
    typeof candidate === "string" &&
    customizeSpecialKindSet.has(candidate as CustomizeSpecialKind)
  );
}

export function isCustomizeWidgetId(candidate: unknown): candidate is string {
  return typeof candidate === "string" && WIDGET_ID_PATTERN.test(candidate);
}

export function copyCustomizeLayoutEntry(
  candidate: unknown,
): CustomizeLayoutEntry {
  if (!candidate || typeof candidate !== "object") {
    throw createModelError("FENNEVIA_CUSTOMIZE_MODEL_ENTRY_INVALID");
  }
  const entry = candidate as Record<string, unknown>;
  if (entry.type === "widget" && isCustomizeWidgetId(entry.id)) {
    return Object.freeze({ id: entry.id, type: "widget" as const });
  }
  if (entry.type === "special" && isCustomizeSpecialKind(entry.kind)) {
    return Object.freeze({ kind: entry.kind, type: "special" as const });
  }
  if (
    entry.type === "fennevia" &&
    (entry.id === "show-bookmarks" ||
      entry.id === "show-downloads" ||
      entry.id === "show-translate")
  ) {
    return Object.freeze({ id: entry.id, type: "fennevia" as const });
  }
  throw createModelError("FENNEVIA_CUSTOMIZE_MODEL_ENTRY_INVALID");
}

function copyLayoutZones(candidate: unknown): CustomizeLayoutZones {
  if (!candidate || typeof candidate !== "object") {
    throw createModelError("FENNEVIA_CUSTOMIZE_MODEL_LAYOUT_INVALID");
  }
  const zones = candidate as Record<string, unknown>;
  const entries: Array<
    readonly [ToolbarZoneName, readonly CustomizeLayoutEntry[]]
  > = [];
  for (const zone of toolbarZoneNames) {
    const zoneEntries = zones[zone];
    if (
      !Array.isArray(zoneEntries) ||
      zoneEntries.length > customizeLayoutBounds.zoneMaxEntries
    ) {
      throw createModelError("FENNEVIA_CUSTOMIZE_MODEL_LAYOUT_INVALID");
    }
    entries.push([
      zone,
      Object.freeze(zoneEntries.map(copyCustomizeLayoutEntry)),
    ]);
  }
  return Object.freeze(Object.fromEntries(entries)) as CustomizeLayoutZones;
}

export function copyCustomizeLayout(candidate: unknown): CustomizeLayout {
  if (!candidate || typeof candidate !== "object") {
    throw createModelError("FENNEVIA_CUSTOMIZE_MODEL_LAYOUT_INVALID");
  }
  const layout = candidate as Record<string, unknown>;
  if (
    layout.version !== 1 ||
    !Array.isArray(layout.adopted) ||
    layout.adopted.length > customizeLayoutBounds.adoptedMaxEntries ||
    layout.adopted.some((id) => !isCustomizeWidgetId(id))
  ) {
    throw createModelError("FENNEVIA_CUSTOMIZE_MODEL_LAYOUT_INVALID");
  }
  return Object.freeze({
    adopted: Object.freeze([...(layout.adopted as string[])]),
    version: 1 as const,
    zones: copyLayoutZones(layout.zones),
  });
}

export function parseCustomizeLayout(text: string): CustomizeLayout | null {
  if (
    typeof text !== "string" ||
    text === "" ||
    text.length > customizeLayoutBounds.serializedMaxLength
  ) {
    return null;
  }
  try {
    return copyCustomizeLayout(JSON.parse(text));
  } catch {
    return null;
  }
}

export function parseCustomizeStyle(text: string): CustomizeStyle | null {
  if (
    typeof text !== "string" ||
    text === "" ||
    text.length > customizeLayoutBounds.serializedMaxLength
  ) {
    return null;
  }
  try {
    const parsed = JSON.parse(text) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object" || parsed.version !== 1) {
      return null;
    }
    return copyToolbarStyleSnapshot({
      ...createDefaultToolbarStyle(),
      ...parsed,
      version: undefined,
    } as unknown as ToolbarStyleSnapshot);
  } catch {
    return null;
  }
}

export function serializeCustomizeStyle(style: CustomizeStyle): string {
  return JSON.stringify({ ...copyToolbarStyleSnapshot(style), version: 1 });
}

const customizePanelV1Keys = new Set([
  "allowCompactWindow",
  "bottomDownloadsEnabled",
  "bottomProgressLight",
  "sidePanelLayout",
  "topProgressLight",
  "version",
]);

const customizePanelV2Keys = new Set([
  "allowCompactWindow",
  "bottomPanelEnabled",
  "bottomProgressLight",
  "leftPanelEnabled",
  "rightPanelEnabled",
  "sidePanelLayout",
  "topProgressLight",
  "version",
]);

const customizePanelV3Keys = new Set([
  "allowCompactWindow",
  "bottomPanelEnabled",
  "bottomProgressLight",
  "leftPanelEnabled",
  "panelDodgeMode",
  "rightPanelEnabled",
  "sidePanelLayout",
  "topProgressLight",
  "version",
]);

export function parseCustomizePanels(text: string): CustomizePanels | null {
  if (
    typeof text !== "string" ||
    text === "" ||
    text.length > customizeLayoutBounds.serializedMaxLength
  ) {
    return null;
  }
  try {
    const parsed = JSON.parse(text) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object") {
      return null;
    }
    if (
      parsed.version === 1 &&
      Object.keys(parsed).every((key) => customizePanelV1Keys.has(key))
    ) {
      const defaults = createDefaultShellPanelConfig();
      return copyShellPanelConfigSnapshot({
        ...defaults,
        allowCompactWindow:
          parsed.allowCompactWindow ?? defaults.allowCompactWindow,
        bottomPanelEnabled:
          parsed.bottomDownloadsEnabled ?? defaults.bottomPanelEnabled,
        bottomProgressLight:
          parsed.bottomProgressLight ?? defaults.bottomProgressLight,
        sidePanelLayout: parsed.sidePanelLayout ?? defaults.sidePanelLayout,
        topProgressLight: parsed.topProgressLight ?? defaults.topProgressLight,
      } as ShellPanelConfigSnapshot);
    }
    if (
      parsed.version === 2 &&
      Object.keys(parsed).every((key) => customizePanelV2Keys.has(key))
    ) {
      return copyShellPanelConfigSnapshot({
        ...createDefaultShellPanelConfig(),
        ...parsed,
        version: undefined,
      } as unknown as ShellPanelConfigSnapshot);
    }
    if (
      parsed.version === 3 &&
      Object.keys(parsed).every((key) => customizePanelV3Keys.has(key))
    ) {
      return copyShellPanelConfigSnapshot({
        ...createDefaultShellPanelConfig(),
        ...parsed,
        version: undefined,
      } as unknown as ShellPanelConfigSnapshot);
    }
    return null;
  } catch {
    return null;
  }
}

export function serializeCustomizePanels(panels: CustomizePanels): string {
  return JSON.stringify({
    ...copyShellPanelConfigSnapshot(panels),
    version: 3,
  });
}
