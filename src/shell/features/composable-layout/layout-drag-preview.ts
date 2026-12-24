// SPDX-License-Identifier: MPL-2.0

import type {
  ToolbarWidgetDragPreviewKind,
  ToolbarWidgetDragSource,
} from "../../../app/toolbar-widget-drag.ts";
import type { FenneviaLocale } from "../../../app/locale-state.ts";
import {
  findToolbarLayoutInstance,
  toolbarLayoutNodeAt,
  type ToolbarLayoutNodeSnapshot,
  type ToolbarPaletteEntrySnapshot,
  type ToolbarWidgetSnapshot,
  type ToolbarWidgetsSnapshot,
} from "../../../app/toolbar-widgets-state.ts";
import {
  localizeLayoutNodeLabel,
  localizeWidgetLabel,
} from "../../locale-ui.ts";

export type LayoutDragStructureIcon =
  "center" | "column" | "expanded" | "padding" | "row";

export type LayoutDragPreviewDescriptor = Readonly<{
  glyph: ToolbarPaletteEntrySnapshot | ToolbarWidgetSnapshot | null;
  kind: ToolbarWidgetDragPreviewKind;
  label: string;
  sourceInstanceId: string;
  structureIcon: LayoutDragStructureIcon | null;
}>;

function descriptorFromPalette(
  entry: ToolbarPaletteEntrySnapshot,
  localeId: FenneviaLocale,
): LayoutDragPreviewDescriptor {
  const structureIcon =
    entry.kind === "container" || entry.kind === "wrapper"
      ? (entry.icon as LayoutDragStructureIcon)
      : null;
  return Object.freeze({
    glyph:
      entry.kind === "container" ||
      entry.kind === "wrapper" ||
      entry.kind === "special"
        ? null
        : entry,
    kind:
      entry.kind === "special"
        ? "space"
        : entry.kind === "container" || entry.kind === "wrapper"
          ? "layout"
          : "control",
    label: localizeWidgetLabel(localeId, entry),
    sourceInstanceId: "",
    structureIcon,
  });
}

function descriptorFromNode(
  node: ToolbarLayoutNodeSnapshot,
  localeId: FenneviaLocale,
): LayoutDragPreviewDescriptor {
  if (node.type !== "item") {
    return Object.freeze({
      glyph: null,
      kind: "layout",
      label: localizeLayoutNodeLabel(localeId, node),
      sourceInstanceId: node.instanceId,
      structureIcon: node.type === "container" ? node.direction : node.kind,
    });
  }
  const structural =
    node.widget.kind === "separator" ||
    node.widget.kind === "spacer" ||
    node.widget.kind === "spring";
  return Object.freeze({
    glyph: structural ? null : node.widget,
    kind: structural ? "space" : "control",
    label: localizeWidgetLabel(localeId, node.widget),
    sourceInstanceId: node.instanceId,
    structureIcon: null,
  });
}

export function resolveLayoutDragPreview(
  source: ToolbarWidgetDragSource | null,
  snapshot: ToolbarWidgetsSnapshot | null,
  localeId: FenneviaLocale,
): LayoutDragPreviewDescriptor | null {
  if (!source || !snapshot) {
    return null;
  }
  if (source.type === "palette") {
    const entry = snapshot.palette.find(
      (candidate) => candidate.token === source.token,
    );
    return entry ? descriptorFromPalette(entry, localeId) : null;
  }
  const location = findToolbarLayoutInstance(
    snapshot.layout,
    source.instanceId,
  );
  const node = location && toolbarLayoutNodeAt(snapshot.layout, location);
  return node ? descriptorFromNode(node, localeId) : null;
}
