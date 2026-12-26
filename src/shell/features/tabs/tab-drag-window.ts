// SPDX-License-Identifier: MPL-2.0

import {
  type BrowserTabsStateAdapter,
  TAB_DRAG_MIME_TYPE,
  type TabDragSnapshot,
} from "../../../app/tab-state.ts";

export const hasTabDragMarker = (transfer: DataTransfer | null): boolean =>
  transfer?.types.includes(TAB_DRAG_MIME_TYPE) === true;

export function attachTabDragWindow(
  node: HTMLElement,
  options: Readonly<{
    tabs: Pick<BrowserTabsStateAdapter, "subscribeDragEnd">;
    inspectActiveDrag: () => TabDragSnapshot | null;
    stopDragScroll: () => void;
    onScroll: () => void;
    onPreview: (
      drag: TabDragSnapshot,
      mode: "hold" | "clear" | "append",
    ) => void;
    onDrop: (drag: TabDragSnapshot) => void;
    onExit: (id?: string) => void;
    onDragEnd: (event: DragEvent) => void;
  }>,
): () => void {
  const view = node.ownerDocument.defaultView;
  const frame = node.closest("#fennevia-shell-frame-host");
  if (!view || !frame) return () => {};

  const route = (event: DragEvent) => {
    if (!hasTabDragMarker(event.dataTransfer)) return;
    const path = event.composedPath();
    // The strip's list and drop zone already inspect and hold their own drag.
    if (event.type === "dragover" && path.includes(node)) return;
    const inFrame = path.includes(frame);
    if (event.type === "drop" && inFrame) return;

    const drag = options.inspectActiveDrag();
    if (!drag) return;
    if (event.type === "drop") {
      event.preventDefault();
      event.stopPropagation();
      options.onDrop(drag);
      return;
    }

    const entering = event.type === "dragenter";
    const external = drag.source === "other-window";
    if (entering && !external) return;
    if (inFrame) {
      options.onPreview(drag, entering ? "hold" : "clear");
      return;
    }
    options.stopDragScroll();
    options.onPreview(drag, external ? "append" : "clear");
    if (entering) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
  };
  const leave = (event: DragEvent) => {
    if (event.relatedTarget !== null) return;
    options.stopDragScroll();
    options.onExit();
  };

  // A pass through a second window can end without any local exit event.
  const unsubscribe = options.tabs.subscribeDragEnd(options.onExit);
  const handlers = [
    ["dragenter", route],
    ["dragover", route],
    ["drop", route],
    ["dragleave", leave],
    ["dragend", options.onDragEnd],
  ] as const;
  const detach = () => {
    for (const [type, handler] of handlers)
      view.removeEventListener(type, handler, true);
    view.removeEventListener("blur", options.stopDragScroll);
    node.removeEventListener("scroll", options.onScroll, true);
    unsubscribe();
    options.stopDragScroll();
  };
  try {
    for (const [type, handler] of handlers)
      view.addEventListener(type, handler, true);
    view.addEventListener("blur", options.stopDragScroll);
    node.addEventListener("scroll", options.onScroll, true);
    return detach;
  } catch (error) {
    detach();
    throw error;
  }
}
