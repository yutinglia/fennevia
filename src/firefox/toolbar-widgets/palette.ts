// SPDX-License-Identifier: MPL-2.0
import {
  featureCompanionProjectWidgetIdSet,
  featurePaletteGroupByProjectWidgetId,
  featurePaletteProjectWidgetIds,
  featurePaletteProjectWidgetIdSet,
  featureProjectWidgetIdSet,
  PALETTE_MAX_ENTRIES,
  projectWidgetIds,
  type ProjectWidgetId,
  type ToolbarPaletteEntrySnapshot,
} from "../../app/toolbar-widgets-state.ts";
import { isComposableSingletonTarget } from "../customize-layout.ts";
import { isCustomizeWidgetId } from "../customize-model.ts";
import type { PaletteTarget } from "./layout-edit.ts";
import {
  NAVBAR_AREA,
  isFunction,
  isNativeRecord,
  readSpecialKind,
  skippedWidgetIdSet,
  type NativeRecord,
} from "./support.ts";

export const projectWidgetPresentation: ReadonlyMap<
  ProjectWidgetId,
  Readonly<{ icon: string; label: string; tooltip: string }>
> = new Map([
  [
    "address-launcher",
    {
      icon: "search",
      label: "Address launcher",
      tooltip: "Open address and search",
    },
  ],
  [
    "application-menu",
    {
      icon: "menu",
      label: "Firefox menu",
      tooltip: "Open the Firefox application menu",
    },
  ],
  ["back", { icon: "back", label: "Back", tooltip: "Go back" }],
  [
    "bookmarks",
    { icon: "bookmark", label: "Bookmarks", tooltip: "Browse bookmarks" },
  ],
  [
    "close-window",
    { icon: "close", label: "Close window", tooltip: "Close this window" },
  ],
  [
    "customize-shell",
    {
      icon: "customize",
      label: "Customize Fennevia",
      tooltip: "Customize panels and widgets",
    },
  ],
  [
    "downloads-status",
    {
      icon: "download",
      label: "Download status",
      tooltip: "Show download progress and status",
    },
  ],
  [
    "extensions",
    {
      icon: "extension",
      label: "Extensions",
      tooltip: "Open Unified Extensions",
    },
  ],
  ["forward", { icon: "forward", label: "Forward", tooltip: "Go forward" }],
  ["home", { icon: "home", label: "Home", tooltip: "Open the home page" }],
  [
    "minimize-window",
    {
      icon: "minimize",
      label: "Minimize window",
      tooltip: "Minimize this window",
    },
  ],
  ["new-tab", { icon: "plus", label: "New tab", tooltip: "Open a new tab" }],
  [
    "private-indicator",
    {
      icon: "private",
      label: "Private browsing",
      tooltip: "Private browsing window",
    },
  ],
  [
    "reload-stop",
    {
      icon: "reload",
      label: "Reload or stop",
      tooltip: "Reload or stop loading",
    },
  ],
  [
    "settings",
    { icon: "settings", label: "Settings", tooltip: "Open Firefox settings" },
  ],
  [
    "show-bookmarks",
    {
      icon: "bookmark",
      label: "Show bookmarks panel",
      tooltip: "Reveal the Fennevia bookmarks panel",
    },
  ],
  [
    "show-downloads",
    {
      icon: "download",
      label: "Open Firefox downloads",
      tooltip: "Open the Firefox downloads panel",
    },
  ],
  [
    "show-translate",
    {
      icon: "translate",
      label: "Translate this page",
      tooltip: "Open Firefox built-in translations",
    },
  ],
  ["tabs", { icon: "tab", label: "Tabs", tooltip: "Browse open tabs" }],
  [
    "toggle-maximize-window",
    {
      icon: "maximize",
      label: "Maximize or restore window",
      tooltip: "Maximize or restore this window",
    },
  ],
  [
    "trust",
    {
      icon: "shield",
      label: "Site trust",
      tooltip: "Open site information and protections",
    },
  ],
]);

const layoutPalette = [
  [{ source: "special", kind: "separator" }, "Separator"],
  [{ source: "special", kind: "spacer" }, "Space"],
  [{ source: "special", kind: "spring" }, "Flexible space"],
  [{ source: "container", direction: "row" }, "Row"],
  [{ source: "container", direction: "column" }, "Column"],
  [{ source: "wrapper", kind: "center" }, "Center"],
  [{ source: "wrapper", kind: "expanded" }, "Expanded"],
  [{ source: "wrapper", kind: "padding" }, "Padding"],
] as const;

// Keep Firefox order and share one authoritative inventory between layout
// resolution and the palette. Never cache native inventory across refreshes.
export function readWidgetInventory(
  ownerWindow: NativeRecord,
  customizableUi: NativeRecord,
): ReadonlySet<string> {
  const ids = new Set<string>();
  let areas: unknown;
  try {
    areas = customizableUi.areas;
  } catch {
    areas = undefined;
  }
  const areaList = Array.isArray(areas) ? areas : [NAVBAR_AREA];
  for (const area of areaList) {
    if (typeof area !== "string") {
      continue;
    }
    let widgetIds: unknown;
    try {
      widgetIds = Reflect.apply(
        customizableUi.getWidgetIdsInArea as (...args: unknown[]) => unknown,
        customizableUi,
        [area],
      );
    } catch {
      continue;
    }
    if (!Array.isArray(widgetIds)) {
      continue;
    }
    for (const widgetId of widgetIds) {
      if (typeof widgetId === "string") {
        ids.add(widgetId);
      }
    }
  }
  if (!isFunction(customizableUi.getUnusedWidgets)) {
    return ids;
  }
  const navToolbox = ownerWindow.gNavToolbox;
  const palette = isNativeRecord(navToolbox) ? navToolbox.palette : undefined;
  if (!isNativeRecord(palette)) {
    return ids;
  }
  try {
    const wrappers = Reflect.apply(
      customizableUi.getUnusedWidgets,
      customizableUi,
      [palette],
    );
    if (!Array.isArray(wrappers)) {
      return ids;
    }
    for (const wrapper of wrappers) {
      if (isNativeRecord(wrapper) && typeof wrapper.id === "string") {
        ids.add(wrapper.id);
      }
    }
    return ids;
  } catch {
    return ids;
  }
}

const orderedProjectWidgetIds = [
  ...featurePaletteProjectWidgetIds,
  ...projectWidgetIds.filter((id) => !featurePaletteProjectWidgetIdSet.has(id)),
];

export function createWidgetPalette() {
  let nextSequence = 0;
  const tokens = new Map<string, string>();
  const targets = new Map<string, PaletteTarget>();

  function register(target: PaletteTarget): string {
    const id =
      "id" in target
        ? target.id
        : target.source === "container"
          ? target.direction
          : target.kind;
    const key = target.source + ":" + id;
    const token = tokens.get(key) ?? "palette-" + ++nextSequence;
    tokens.set(key, token);
    targets.set(token, Object.freeze(target));
    return token;
  }

  function build(
    allowMultiple: boolean,
    placedProject: ReadonlySet<ProjectWidgetId>,
    placedFirefox: ReadonlySet<string>,
    inventory: ReadonlySet<string>,
    readNative: (
      id: string,
    ) => Omit<ToolbarPaletteEntrySnapshot, "token"> | null,
  ): readonly ToolbarPaletteEntrySnapshot[] {
    targets.clear();
    const entries: ToolbarPaletteEntrySnapshot[] = [];
    const availableProjectWidgetIds = orderedProjectWidgetIds.filter(
      (id) =>
        !placedProject.has(id) ||
        (allowMultiple &&
          !isComposableSingletonTarget({ source: "project", id })),
    );
    const availableFeatureGroups = new Set(
      availableProjectWidgetIds
        .filter((id) => featureProjectWidgetIdSet.has(id))
        .map((id) => featurePaletteGroupByProjectWidgetId[id]),
    );
    for (const id of availableProjectWidgetIds) {
      const presentation = projectWidgetPresentation.get(id);
      const token = register({ id, source: "project" });
      const fixedFeatureGroup = featurePaletteGroupByProjectWidgetId[id] ?? "";
      const isFeature = featureProjectWidgetIdSet.has(id);
      const isAvailableCompanion =
        featureCompanionProjectWidgetIdSet.has(id) &&
        fixedFeatureGroup !== "" &&
        availableFeatureGroups.has(fixedFeatureGroup);
      entries.push(
        Object.freeze({
          featureGroup:
            isFeature || isAvailableCompanion ? fixedFeatureGroup : "",
          icon: presentation?.icon ?? "generic",
          iconUrl: "",
          kind: isFeature
            ? ("feature" as const)
            : isAvailableCompanion
              ? ("feature-companion" as const)
              : ("project" as const),
          label: presentation?.label ?? "Fennevia widget",
          token,
        }),
      );
    }

    for (const id of inventory) {
      // Always reserve room for the layout tools, even on very full profiles.
      if (entries.length >= PALETTE_MAX_ENTRIES - layoutPalette.length) break;
      if (
        (!allowMultiple && placedFirefox.has(id)) ||
        skippedWidgetIdSet.has(id) ||
        readSpecialKind(id) !== null ||
        !isCustomizeWidgetId(id)
      )
        continue;
      const entry = readNative(id);
      if (entry)
        entries.push(
          Object.freeze({
            ...entry,
            token: register({ id, source: "firefox" }),
          }),
        );
    }
    for (const [target, label] of layoutPalette) {
      const key =
        target.source === "container" ? target.direction : target.kind;
      const token = register(target);
      entries.push(
        Object.freeze({
          featureGroup: "" as const,
          icon: target.source === "special" ? "" : key,
          iconUrl: "",
          kind: target.source,
          label,
          token,
        }),
      );
    }

    // Tokens survive unchanged refreshes. Forget removed entries and never
    // reassign their old tokens to a different item.
    for (const [key, token] of tokens) {
      if (!targets.has(token)) tokens.delete(key);
    }
    return Object.freeze(entries);
  }
  return {
    build,
    targets: targets as ReadonlyMap<string, PaletteTarget>,
    clear() {
      targets.clear();
      tokens.clear();
    },
  };
}
