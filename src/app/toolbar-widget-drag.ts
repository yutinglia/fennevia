import {
  copyToolbarWidgetsEditOperation,
  findToolbarLayoutInstance,
  isToolbarPaletteToken,
  type ToolbarLayoutZonesSnapshot,
  type ToolbarWidgetsEditOperation,
  type ToolbarZoneName,
} from "./toolbar-widgets-state.ts";

export const toolbarWidgetDragMimeType =
  "application/x-fennevia-toolbar-widget";

const LAYOUT_INSTANCE_PATTERN = /^layout-[1-9][0-9]{0,5}$/u;
const DRAG_AUTOSCROLL_THRESHOLD = 48;
const DRAG_AUTOSCROLL_MAX_DELTA = 18;

export type ToolbarWidgetDragPreviewKind = "control" | "layout" | "space";

export type ToolbarWidgetDragPreviewSize = Readonly<{
  blockSize: number;
  inlineSize: number;
}>;

export type ToolbarWidgetDragImageOffset = Readonly<{
  x: number;
  y: number;
}>;

export type ToolbarWidgetDragSource =
  | Readonly<{ token: string; type: "palette" }>
  | Readonly<{ instanceId: string; type: "layout-node" }>;

export type ToolbarWidgetDropTarget =
  | Readonly<{ type: "palette" }>
  | Readonly<{
      insertBefore: number;
      parentPath: readonly number[];
      type: "layout";
      zone: ToolbarZoneName;
    }>;

let activeDrag: ToolbarWidgetDragSource | null = null;
const dragListeners = new Set<
  (source: ToolbarWidgetDragSource | null) => void
>();

function publishToolbarWidgetDrag(): void {
  for (const listener of dragListeners) {
    listener(activeDrag);
  }
}

export function copyToolbarWidgetDragSource(
  candidate: unknown,
): ToolbarWidgetDragSource {
  if (!candidate || typeof candidate !== "object") {
    throw new Error("FENNEVIA_TOOLBAR_WIDGET_DRAG_SOURCE_INVALID");
  }
  const source = candidate as Record<string, unknown>;
  if (source.type === "palette" && isToolbarPaletteToken(source.token)) {
    return Object.freeze({ token: source.token, type: "palette" as const });
  }
  if (
    source.type === "layout-node" &&
    typeof source.instanceId === "string" &&
    LAYOUT_INSTANCE_PATTERN.test(source.instanceId)
  ) {
    return Object.freeze({
      instanceId: source.instanceId,
      type: "layout-node" as const,
    });
  }
  throw new Error("FENNEVIA_TOOLBAR_WIDGET_DRAG_SOURCE_INVALID");
}

export function serializeToolbarWidgetDrag(
  source: ToolbarWidgetDragSource,
): string {
  return JSON.stringify(copyToolbarWidgetDragSource(source));
}

export function startToolbarWidgetDrag(
  source: ToolbarWidgetDragSource,
): ToolbarWidgetDragSource {
  const copied = copyToolbarWidgetDragSource(source);
  activeDrag = copied;
  publishToolbarWidgetDrag();
  return copied;
}

export function getActiveToolbarWidgetDrag(): ToolbarWidgetDragSource | null {
  return activeDrag;
}

export function clearToolbarWidgetDrag(): void {
  if (activeDrag === null) {
    return;
  }
  activeDrag = null;
  publishToolbarWidgetDrag();
}

export function subscribeToolbarWidgetDrag(
  listener: (source: ToolbarWidgetDragSource | null) => void,
): () => void {
  dragListeners.add(listener);
  listener(activeDrag);
  return () => {
    dragListeners.delete(listener);
  };
}

export function resolveWidgetInsertBefore(
  itemMids: readonly number[],
  pointer: number,
): number | null {
  if (!Array.isArray(itemMids) || !Number.isFinite(pointer)) {
    return null;
  }
  if (itemMids.some((midpoint) => !Number.isFinite(midpoint))) {
    return null;
  }
  let insertBefore = itemMids.length;
  for (const [index, midpoint] of itemMids.entries()) {
    if (pointer < midpoint) {
      insertBefore = index;
      break;
    }
  }
  return insertBefore;
}

export function resolveToolbarWidgetDragPreviewSize(
  kind: ToolbarWidgetDragPreviewKind,
  direction: "column" | "row",
): ToolbarWidgetDragPreviewSize {
  const primarySize = kind === "space" ? 32 : kind === "layout" ? 112 : 168;
  const crossSize = kind === "space" ? 32 : 44;
  return Object.freeze(
    direction === "row"
      ? { blockSize: crossSize, inlineSize: primarySize }
      : { blockSize: kind === "space" ? 32 : 52, inlineSize: 220 },
  );
}

export function resolveToolbarWidgetDragImageOffset(
  pointerX: number,
  pointerY: number,
  sourceBounds: Readonly<{
    height: number;
    left: number;
    top: number;
    width: number;
  }>,
  previewSize: ToolbarWidgetDragPreviewSize,
): ToolbarWidgetDragImageOffset | null {
  if (
    !Number.isFinite(pointerX) ||
    !Number.isFinite(pointerY) ||
    !Number.isFinite(sourceBounds.left) ||
    !Number.isFinite(sourceBounds.top) ||
    !Number.isFinite(sourceBounds.width) ||
    !Number.isFinite(sourceBounds.height) ||
    !Number.isFinite(previewSize.inlineSize) ||
    !Number.isFinite(previewSize.blockSize) ||
    sourceBounds.width <= 0 ||
    sourceBounds.height <= 0 ||
    previewSize.inlineSize <= 0 ||
    previewSize.blockSize <= 0
  ) {
    return null;
  }
  const xRatio = Math.min(
    1,
    Math.max(0, (pointerX - sourceBounds.left) / sourceBounds.width),
  );
  const yRatio = Math.min(
    1,
    Math.max(0, (pointerY - sourceBounds.top) / sourceBounds.height),
  );
  return Object.freeze({
    x: Math.round(previewSize.inlineSize * xRatio),
    y: Math.round(previewSize.blockSize * yRatio),
  });
}

export function resolveToolbarWidgetDragAutoScrollDelta(
  pointer: number,
  start: number,
  end: number,
  threshold = DRAG_AUTOSCROLL_THRESHOLD,
  maximumDelta = DRAG_AUTOSCROLL_MAX_DELTA,
): number {
  if (
    !Number.isFinite(pointer) ||
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    !Number.isFinite(threshold) ||
    !Number.isFinite(maximumDelta) ||
    end <= start ||
    threshold <= 0 ||
    maximumDelta <= 0
  ) {
    return 0;
  }
  const boundedThreshold = Math.min(threshold, (end - start) / 2);
  if (pointer < start + boundedThreshold) {
    const intensity = Math.min(
      1,
      Math.max(0, (start + boundedThreshold - pointer) / boundedThreshold),
    );
    return -Math.max(1, Math.ceil(maximumDelta * intensity));
  }
  if (pointer > end - boundedThreshold) {
    const intensity = Math.min(
      1,
      Math.max(0, (pointer - (end - boundedThreshold)) / boundedThreshold),
    );
    return Math.max(1, Math.ceil(maximumDelta * intensity));
  }
  return 0;
}

export function createToolbarWidgetDropEdit(
  source: ToolbarWidgetDragSource,
  target: ToolbarWidgetDropTarget,
  revision: number,
  layout?: ToolbarLayoutZonesSnapshot,
): ToolbarWidgetsEditOperation | null {
  if (!target || (target.type !== "palette" && target.type !== "layout")) {
    return null;
  }
  try {
    const drag = copyToolbarWidgetDragSource(source);
    if (drag.type === "palette") {
      return target.type === "layout"
        ? copyToolbarWidgetsEditOperation({
            index: target.insertBefore,
            parentPath: target.parentPath,
            revision,
            token: drag.token,
            type: "add-node",
            zone: target.zone,
          })
        : null;
    }
    const location =
      layout && findToolbarLayoutInstance(layout, drag.instanceId);
    if (!location) {
      return null;
    }
    return copyToolbarWidgetsEditOperation(
      target.type === "palette"
        ? { location, revision, type: "remove-node" }
        : {
            from: location,
            revision,
            to: {
              index: target.insertBefore,
              parentPath: target.parentPath,
              zone: target.zone,
            },
            type: "move-node",
          },
    );
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message === "FENNEVIA_TOOLBAR_WIDGET_DRAG_SOURCE_INVALID" ||
        error.name === "FenneviaToolbarWidgetsStateError")
    ) {
      return null;
    }
    throw error;
  }
}
