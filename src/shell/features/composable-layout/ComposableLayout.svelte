<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import { onDestroy, tick } from "svelte";

  import type { AddressPopupController } from "../../../app/address-popup";
  import type { BrowserBookmarksStateAdapter } from "../../../app/bookmark-state";
  import type { BrowserToolsStateAdapter } from "../../../app/browser-tools-state";
  import type { CustomizeSessionController } from "../../../app/customize-session";
  import type { BrowserDownloadsStateAdapter } from "../../../app/download-state";
  import type {
    EdgeName,
    EdgeShellController,
  } from "../../../app/edge-surfaces";
  import { translate } from "../../../app/i18n";
  import type { FenneviaLocale } from "../../../app/locale-state";
  import type { BrowserNavigationStateAdapter } from "../../../app/navigation-state";
  import type { BrowserTabsStateAdapter } from "../../../app/tab-state";
  import {
    clearToolbarWidgetDrag,
    createToolbarWidgetDropEdit,
    getActiveToolbarWidgetDrag,
    resolveToolbarWidgetDragAutoScrollDelta,
    resolveToolbarWidgetDragImageOffset,
    resolveToolbarWidgetDragPreviewSize,
    resolveWidgetInsertBefore,
    serializeToolbarWidgetDrag,
    startToolbarWidgetDrag,
    subscribeToolbarWidgetDrag,
    toolbarWidgetDragMimeType,
    type ToolbarWidgetDragSource,
  } from "../../../app/toolbar-widget-drag";
  import {
    defaultToolbarLayoutDirection,
    toolbarLayoutParent,
    type BrowserToolbarWidgetsState,
    type BrowserToolbarWidgetsStateAdapter,
    type ToolbarLayoutDirection,
    type ToolbarLayoutNodeSnapshot,
    type ToolbarWidgetsEditOperation,
  } from "../../../app/toolbar-widgets-state";
  import type { BrowserWindowControlsStateAdapter } from "../../../app/window-controls-state";
  import { findEnabledWidgetEdge } from "../../runtime/panel-layout";
  import FirefoxToolbarWidget from "./FirefoxToolbarWidget.svelte";
  import LayoutDragPreview from "./LayoutDragPreview.svelte";
  import ProjectWidget from "./ProjectWidget.svelte";
  import WindowControlsDock from "./WindowControlsDock.svelte";
  import {
    collectAdjacentWindowControls,
    isWindowControlNode,
  } from "./window-control-layout";
  import { resolveLayoutDragPreview } from "./layout-drag-preview";
  import { localizeLayoutNodeLabel, zoneDisplayName } from "../../locale-ui";

  type Props = Readonly<{
    addressPopup: AddressPopupController;
    bookmarks: BrowserBookmarksStateAdapter;
    browserTools?: BrowserToolsStateAdapter;
    customizeOpen: boolean;
    customizeSession?: CustomizeSessionController;
    downloads: BrowserDownloadsStateAdapter;
    edge: EdgeName;
    localeId: FenneviaLocale;
    navigation: BrowserNavigationStateAdapter;
    onDismiss: (edge: EdgeName) => void;
    onFatalError: (error: unknown) => void;
    onOpenAddress: () => boolean;
    onSetCustomizeOpen: (open: boolean) => void;
    selectedInstanceId: string | null;
    shell: EdgeShellController;
    state: BrowserToolbarWidgetsState | null;
    tabs: BrowserTabsStateAdapter;
    toolbarWidgets?: BrowserToolbarWidgetsStateAdapter;
    windowControls: BrowserWindowControlsStateAdapter;
    windowKind: "normal" | "private";
  }>;

  type DropPreview = Readonly<{
    index: number;
    parentKey: string;
  }>;

  type DropGeometry = Readonly<{
    direction: ToolbarLayoutDirection;
    itemMids: readonly number[];
    parentKey: string;
    containerStart: number;
    scrollPosition: number;
  }>;

  const props: Props = $props();
  let root: HTMLDivElement | undefined = $state();
  let activeDrag: ToolbarWidgetDragSource | null = $state(null);
  let dropPreview: DropPreview | null = $state(null);
  let announcement = $state("");
  let dropGeometry: DropGeometry | null = null;
  let autoScrollFrame: number | null = null;
  let autoScrollInline = 0;
  let autoScrollBlock = 0;
  let autoScrollTarget: HTMLElement | null = null;
  let rootDirection = $derived(defaultToolbarLayoutDirection(props.edge));
  let bookmarksEdge = $derived(
    findEnabledWidgetEdge(props.state?.snapshot, "bookmarks"),
  );
  let nodes = $derived(props.state?.snapshot.layout[props.edge] ?? []);
  let revision = $derived(props.state?.revision ?? 0);
  let dragDescriptor = $derived(
    resolveLayoutDragPreview(
      activeDrag,
      props.state?.snapshot ?? null,
      props.localeId,
    ),
  );
  let baseContainerInstanceId = $derived(
    nodes.length === 1 &&
      nodes[0]?.type === "container" &&
      nodes[0].direction === rootDirection
      ? nodes[0].instanceId
      : null,
  );
  let rootDropParentPath = $derived<readonly number[]>(
    baseContainerInstanceId ? Object.freeze([0]) : Object.freeze([]),
  );

  const pathKey = (path: readonly number[]): string =>
    path.length === 0 ? "root" : path.join(".");

  const stopAutoScroll = (): void => {
    const view = root?.ownerDocument.defaultView;
    if (autoScrollFrame !== null && view) {
      view.cancelAnimationFrame(autoScrollFrame);
    }
    autoScrollFrame = null;
    autoScrollInline = 0;
    autoScrollBlock = 0;
    autoScrollTarget = null;
  };

  const clearDropFeedback = (): void => {
    dropPreview = null;
    dropGeometry = null;
    stopAutoScroll();
  };

  $effect(() =>
    subscribeToolbarWidgetDrag((source) => {
      activeDrag = source;
      clearDropFeedback();
    }),
  );

  $effect(() => {
    if (!props.customizeOpen) {
      clearDropFeedback();
    }
  });

  onDestroy(() => {
    clearDropFeedback();
  });

  const focusEditableNode = (element: HTMLElement | null | undefined): void => {
    const selector = element?.querySelector<HTMLElement>(
      ":scope > [data-fennevia-layout-keyboard-selector]",
    );
    const target =
      selector ??
      (element?.matches("[data-fennevia-composable-layout]") ? element : root);
    target?.focus({ preventScroll: true });
  };

  const runEdit = async (
    operation: ToolbarWidgetsEditOperation,
    focusInstanceId?: string,
    fallbackPath?: readonly number[],
    successMessage = "",
  ): Promise<boolean> => {
    announcement = "";
    try {
      await props.toolbarWidgets?.edit(operation);
      await tick();
      const focusTarget = focusInstanceId
        ? root?.querySelector<HTMLElement>(
            `[data-fennevia-layout-instance="${focusInstanceId}"]`,
          )
        : null;
      const fallback = fallbackPath
        ? root?.querySelector<HTMLElement>(
            `[data-fennevia-layout-path="${pathKey(fallbackPath)}"]`,
          )
        : root;
      focusEditableNode(focusTarget ?? fallback);
      announcement = successMessage;
      return true;
    } catch {
      announcement = translate(props.localeId, "customize.editFailed");
      return false;
    }
  };

  const nodeLabel = (node: ToolbarLayoutNodeSnapshot): string =>
    localizeLayoutNodeLabel(props.localeId, node);

  // Only named editing groups belong in the accessibility tree.
  const layoutGroup = (label: string | undefined) =>
    label === undefined
      ? ({ role: "presentation" } as const)
      : ({ role: "group", "aria-label": label } as const);

  const selectNode = (node: ToolbarLayoutNodeSnapshot): void => {
    if (!props.customizeOpen || props.selectedInstanceId === node.instanceId) {
      return;
    }
    props.customizeSession?.setSelectedInstance(node.instanceId);
    props.customizeSession?.setLastFocusedZone(props.edge);
    announcement = translate(props.localeId, "customize.nodeSelected", {
      label: nodeLabel(node),
    });
  };

  const clearSelection = (): void => {
    if (!props.selectedInstanceId) {
      return;
    }
    if (props.customizeSession?.clearSelectedInstance()) {
      announcement = translate(
        props.localeId,
        "customize.nodeSelectionCleared",
      );
    }
  };

  const focusInspector = (node: ToolbarLayoutNodeSnapshot): void => {
    selectNode(node);
    void tick()
      .then(() => {
        root?.ownerDocument
          .getElementById(`fennevia-widget-inspector-${node.instanceId}`)
          ?.querySelector<HTMLElement>(
            "[data-fennevia-widget-config-action]:not(:disabled)",
          )
          ?.focus({ preventScroll: true });
      })
      .catch(props.onFatalError);
  };

  const isStructuralItem = (node: ToolbarLayoutNodeSnapshot): boolean =>
    node.type === "item" &&
    (node.widget.kind === "separator" ||
      node.widget.kind === "spacer" ||
      node.widget.kind === "spring");

  const selectEmptyPanel = (): void => {
    props.customizeSession?.setLastFocusedZone(props.edge);
    announcement = translate(props.localeId, "customize.emptyPanelSelected");
  };

  const moveSibling = (
    node: ToolbarLayoutNodeSnapshot,
    path: readonly number[],
    delta: -1 | 1,
  ): void => {
    const snapshot = props.state?.snapshot;
    if (!snapshot || path.length === 0) {
      return;
    }
    const location = { path, zone: props.edge } as const;
    const parent = toolbarLayoutParent(snapshot.layout, location);
    const index = path.at(-1) as number;
    if (
      !parent ||
      index + delta < 0 ||
      index + delta >= parent.children.length
    ) {
      return;
    }
    void runEdit(
      {
        from: location,
        revision,
        to: {
          index: delta < 0 ? index - 1 : index + 2,
          parentPath: parent.parentPath,
          zone: props.edge,
        },
        type: "move-node",
      },
      node.instanceId,
    );
  };

  const removeNode = (
    node: ToolbarLayoutNodeSnapshot,
    path: readonly number[],
  ): void => {
    if (node.type === "item" && node.projectId === "customize-shell") {
      announcement = translate(props.localeId, "customize.required");
      return;
    }
    void runEdit(
      {
        location: { path, zone: props.edge },
        revision,
        type: "remove-node",
      },
      undefined,
      path.slice(0, -1),
    );
  };

  const beginDrag = (
    event: DragEvent,
    node: ToolbarLayoutNodeSnapshot,
    direction: ToolbarLayoutDirection,
  ): void => {
    // A child widget can own an independent HTML drag session (for example,
    // a tab). Do not let this layout-node handler cancel its bubbled event.
    if (event.target !== event.currentTarget) {
      return;
    }
    if (!props.customizeOpen || !event.dataTransfer) {
      event.preventDefault();
      return;
    }
    const source = startToolbarWidgetDrag({
      instanceId: node.instanceId,
      type: "layout-node",
    });
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData(
      toolbarWidgetDragMimeType,
      serializeToolbarWidgetDrag(source),
    );
    event.dataTransfer.setData("text/plain", source.type);
    selectNode(node);
    event.stopPropagation();
    const sourceElement =
      event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
    const image = sourceElement?.querySelector<HTMLElement>(
      ":scope > [data-fennevia-layout-drag-image]",
    );
    if (sourceElement && image) {
      const size = resolveToolbarWidgetDragPreviewSize(
        isStructuralItem(node)
          ? "space"
          : node.type === "item"
            ? "control"
            : "layout",
        direction,
      );
      const sourceBounds = sourceElement.getBoundingClientRect();
      const offset = resolveToolbarWidgetDragImageOffset(
        event.clientX,
        event.clientY,
        sourceBounds,
        size,
      );
      event.dataTransfer.setDragImage(
        image,
        offset?.x ?? Math.round(size.inlineSize / 2),
        offset?.y ?? Math.round(size.blockSize / 2),
      );
    }
    props.customizeSession?.setLastFocusedZone(props.edge);
  };

  const dropContainer = (
    event: DragEvent,
    parentPath: readonly number[],
  ): HTMLElement | null => {
    const currentTarget = event.currentTarget;
    let container = currentTarget;
    if (
      currentTarget === root &&
      baseContainerInstanceId &&
      parentPath.length === 1 &&
      parentPath[0] === 0
    ) {
      container = root.querySelector<HTMLElement>(
        "[data-fennevia-layout-base]",
      );
    }
    return container instanceof HTMLElement ? container : null;
  };

  const insertionIndex = (
    event: DragEvent,
    parentPath: readonly number[],
    direction: ToolbarLayoutDirection,
  ): number | null => {
    const container = dropContainer(event, parentPath);
    if (!container) {
      return null;
    }
    const parentKey = pathKey(parentPath);
    const scrollPosition =
      direction === "row" ? container.scrollLeft : container.scrollTop;
    const bounds = container.getBoundingClientRect();
    const containerStart = direction === "row" ? bounds.left : bounds.top;
    if (
      !dropGeometry ||
      dropGeometry.parentKey !== parentKey ||
      dropGeometry.direction !== direction
    ) {
      const children = Array.from(container.children).filter(
        (child): child is HTMLElement =>
          child instanceof HTMLElement &&
          child.hasAttribute("data-fennevia-layout-node"),
      );
      dropGeometry = Object.freeze({
        direction,
        itemMids: Object.freeze(
          children.map((child) => {
            const bounds = child.getBoundingClientRect();
            return direction === "row"
              ? bounds.left + bounds.width / 2
              : bounds.top + bounds.height / 2;
          }),
        ),
        parentKey,
        containerStart,
        scrollPosition,
      });
    }
    const scrollDelta = scrollPosition - dropGeometry.scrollPosition;
    const containerDelta = containerStart - dropGeometry.containerStart;
    const mids = dropGeometry.itemMids.map(
      (midpoint) => midpoint - scrollDelta + containerDelta,
    );
    return resolveWidgetInsertBefore(
      mids,
      direction === "row" ? event.clientX : event.clientY,
    );
  };

  const runAutoScroll = (): void => {
    const view = root?.ownerDocument.defaultView;
    if (
      !root ||
      !view ||
      !activeDrag ||
      !autoScrollTarget ||
      !root.contains(autoScrollTarget)
    ) {
      stopAutoScroll();
      return;
    }
    autoScrollTarget.scrollLeft += autoScrollInline;
    autoScrollTarget.scrollTop += autoScrollBlock;
    if (autoScrollInline === 0 && autoScrollBlock === 0) {
      stopAutoScroll();
      return;
    }
    autoScrollFrame = view.requestAnimationFrame(runAutoScroll);
  };

  const updateAutoScroll = (
    event: DragEvent,
    parentPath: readonly number[],
  ): void => {
    const container = dropContainer(event, parentPath);
    const target = container?.closest<HTMLElement>(
      "[data-fennevia-layout-container], [data-fennevia-composable-layout]",
    );
    if (!root || !target) {
      stopAutoScroll();
      return;
    }
    autoScrollTarget = target;
    const bounds = target.getBoundingClientRect();
    autoScrollInline =
      target.scrollWidth > target.clientWidth
        ? resolveToolbarWidgetDragAutoScrollDelta(
            event.clientX,
            bounds.left,
            bounds.right,
          )
        : 0;
    autoScrollBlock =
      target.scrollHeight > target.clientHeight
        ? resolveToolbarWidgetDragAutoScrollDelta(
            event.clientY,
            bounds.top,
            bounds.bottom,
          )
        : 0;
    const view = root.ownerDocument.defaultView;
    if (
      view &&
      autoScrollFrame === null &&
      (autoScrollInline !== 0 || autoScrollBlock !== 0)
    ) {
      autoScrollFrame = view.requestAnimationFrame(runAutoScroll);
    } else if (autoScrollInline === 0 && autoScrollBlock === 0) {
      stopAutoScroll();
    }
  };

  const handleDragOver = (
    event: DragEvent,
    parentPath: readonly number[],
    direction: ToolbarLayoutDirection,
  ): void => {
    if (!props.customizeOpen || !getActiveToolbarWidgetDrag()) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = "move";
    }
    updateAutoScroll(event, parentPath);
    const index = insertionIndex(event, parentPath, direction);
    if (index !== null) {
      const parentKey = pathKey(parentPath);
      if (dropPreview?.index !== index || dropPreview.parentKey !== parentKey) {
        dropPreview = { index, parentKey };
        if (dragDescriptor) {
          announcement = translate(
            props.localeId,
            "customize.dragDestination",
            {
              label: dragDescriptor.label,
              position: index + 1,
              zone: zoneDisplayName(props.localeId, props.edge),
            },
          );
        }
      }
      props.customizeSession?.setLastFocusedZone(props.edge);
    }
  };

  const handleDrop = (
    event: DragEvent,
    parentPath: readonly number[],
    direction: ToolbarLayoutDirection,
  ): void => {
    if (!props.customizeOpen) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const source = getActiveToolbarWidgetDrag();
    const snapshot = props.state?.snapshot;
    const index = insertionIndex(event, parentPath, direction) ?? 0;
    const droppedLabel = dragDescriptor?.label ?? "";
    const operation =
      source && snapshot
        ? createToolbarWidgetDropEdit(
            source,
            {
              insertBefore: index,
              parentPath,
              type: "layout",
              zone: props.edge,
            },
            revision,
            snapshot.layout,
          )
        : null;
    clearDropFeedback();
    clearToolbarWidgetDrag();
    if (operation) {
      void runEdit(
        operation,
        source?.type === "layout-node" ? source.instanceId : undefined,
        undefined,
        droppedLabel
          ? translate(props.localeId, "customize.dragCompleted", {
              label: droppedLabel,
              zone: zoneDisplayName(props.localeId, props.edge),
            })
          : "",
      );
    }
  };

  const handleDragLeave = (event: DragEvent): void => {
    const current = event.currentTarget;
    const related = event.relatedTarget;
    if (
      current instanceof Node &&
      related instanceof Node &&
      current.contains(related)
    ) {
      return;
    }
    clearDropFeedback();
  };

  const handleNodeKeydown = (
    event: KeyboardEvent,
    node: ToolbarLayoutNodeSnapshot,
    path: readonly number[],
    direction: ToolbarLayoutDirection,
  ): void => {
    if (!props.customizeOpen) {
      return;
    }
    if (event.key === "Escape" && props.selectedInstanceId) {
      event.preventDefault();
      event.stopPropagation();
      clearSelection();
      return;
    }
    if (
      event.key === "Enter" &&
      !event.altKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.shiftKey
    ) {
      event.preventDefault();
      event.stopPropagation();
      focusInspector(node);
      return;
    }
    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      event.stopPropagation();
      removeNode(node, path);
      return;
    }
    if (!event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) {
      return;
    }
    const previous = direction === "row" ? "ArrowLeft" : "ArrowUp";
    const next = direction === "row" ? "ArrowRight" : "ArrowDown";
    if (event.key === previous || event.key === next) {
      event.preventDefault();
      event.stopPropagation();
      moveSibling(node, path, event.key === previous ? -1 : 1);
    }
  };
</script>

{#snippet renderDropSlot(
  parentKey: string,
  index: number,
  direction: ToolbarLayoutDirection,
)}
  {#if dropPreview?.parentKey === parentKey &&
    dropPreview.index === index &&
    dragDescriptor}
    <LayoutDragPreview descriptor={dragDescriptor} {direction} />
  {/if}
{/snippet}

{#snippet renderNodes(
  children: readonly ToolbarLayoutNodeSnapshot[],
  parentPath: readonly number[],
  direction: ToolbarLayoutDirection,
)}
  {#each children as node, index (node.instanceId)}
    {#if !props.customizeOpen && isWindowControlNode(node)}
      <WindowControlsDock
        {direction}
        nodes={collectAdjacentWindowControls(children, index)}
        localeId={props.localeId}
        onFatalError={props.onFatalError}
        windowControls={props.windowControls}
      />
    {:else}
      {@render renderDropSlot(pathKey(parentPath), index, direction)}
      {const path = $derived([...parentPath, index])}
      {const isBaseContainer = $derived(
        node.instanceId === baseContainerInstanceId,
      )}
      {const structuralItem = $derived(isStructuralItem(node))}
      {const dragPreviewKind = $derived(
        structuralItem ? "space" : node.type === "item" ? "control" : "layout",
      )}
      {const dragPreviewSize = $derived(
        resolveToolbarWidgetDragPreviewSize(dragPreviewKind, direction),
      )}
      <div
        {...layoutGroup(
          props.customizeOpen && !isBaseContainer ? nodeLabel(node) : undefined,
        )}
        class={[
          "fennevia-layout-node",
          {
            "fennevia-layout-node--base": isBaseContainer,
            "fennevia-layout-node--container": node.type === "container",
            "fennevia-layout-node--expanded":
              node.type === "wrapper" && node.kind === "expanded",
            "fennevia-layout-node--editing":
              props.customizeOpen && !isBaseContainer,
            "fennevia-layout-node--special": structuralItem,
            "fennevia-layout-node--wrapper": node.type === "wrapper",
          },
        ]}
        data-fennevia-layout-instance={node.instanceId}
        data-fennevia-layout-node=""
        data-fennevia-layout-node-type={node.type}
        data-fennevia-layout-selected={props.selectedInstanceId ===
        node.instanceId
          ? true
          : undefined}
        data-fennevia-layout-source={activeDrag?.type === "layout-node" &&
        activeDrag.instanceId === node.instanceId
          ? true
          : undefined}
        data-fennevia-layout-special-kind={structuralItem &&
        node.type === "item"
          ? node.widget.kind
          : undefined}
        data-fennevia-layout-path={pathKey(path)}
        draggable={props.customizeOpen && !isBaseContainer}
        ondragend={() => {
          clearDropFeedback();
          clearToolbarWidgetDrag();
        }}
        ondragstart={(event) => beginDrag(event, node, direction)}
        onkeydown={(event) => handleNodeKeydown(event, node, path, direction)}
        onpointerdown={(event) => {
          if (event.button === 0) {
            event.stopPropagation();
            selectNode(node);
            event.currentTarget
              .querySelector<HTMLButtonElement>(
                ":scope > [data-fennevia-layout-keyboard-selector]",
              )
              ?.focus({ preventScroll: true });
          }
        }}
        tabindex="-1"
      >
        {#if props.customizeOpen && !isBaseContainer}
          <button
            aria-controls={props.selectedInstanceId === node.instanceId
              ? `fennevia-widget-inspector-${node.instanceId}`
              : undefined}
            aria-expanded={props.selectedInstanceId === node.instanceId}
            aria-label={translate(
              props.localeId,
              "customize.editNodeWithHint",
              {
                label: nodeLabel(node),
              },
            )}
            class="fennevia-layout-node__keyboard-selector"
            data-fennevia-layout-keyboard-selector=""
            onclick={() => focusInspector(node)}
            onfocus={() => selectNode(node)}
            type="button"
          ></button>
        {/if}

        {#if props.customizeOpen && !isBaseContainer}
          <div
            aria-hidden="true"
            class="fennevia-layout-drag-image"
            data-fennevia-layout-drag-image={dragPreviewKind}
            lang={props.localeId}
            style:--fennevia-drag-preview-block={`${dragPreviewSize.blockSize}px`}
            style:--fennevia-drag-preview-inline={`${dragPreviewSize.inlineSize}px`}
          >
            <span class="fennevia-layout-drag-image__icon">
              {dragPreviewKind === "space" ? "·" : "⋮⋮"}
            </span>
            <span class="fennevia-layout-drag-image__label">
              {nodeLabel(node)}
            </span>
          </div>
        {/if}

        {#if props.customizeOpen &&
          !isBaseContainer &&
          (node.type !== "item" || structuralItem)}
          <span
            aria-hidden="true"
            class="fennevia-layout-node__structure-label"
            data-fennevia-layout-structure-label=""
          >
            {nodeLabel(node)}
          </span>
        {/if}

        {#if node.type === "container"}
          <div
            {...layoutGroup(
              props.customizeOpen
                ? node.direction === "row"
                  ? translate(props.localeId, "customize.rowDropArea")
                  : translate(props.localeId, "customize.columnDropArea")
                : undefined,
            )}
            class={[
              "fennevia-layout-container",
              {
                "fennevia-layout-container--column":
                  node.direction === "column",
                "fennevia-layout-container--padded":
                  node.padding === "standard",
                "fennevia-layout-container--row": node.direction === "row",
              },
            ]}
            data-fennevia-layout-container={node.direction}
            data-fennevia-layout-base={isBaseContainer
              ? node.direction
              : undefined}
            data-fennevia-layout-drop={dropPreview?.parentKey === pathKey(path)
              ? String(dropPreview.index)
              : undefined}
            data-fennevia-window-drag-region=""
            ondragover={(event) => handleDragOver(event, path, node.direction)}
            ondrop={(event) => handleDrop(event, path, node.direction)}
          >
            {#if props.customizeOpen &&
              node.children.length === 0 &&
              dropPreview?.parentKey !== pathKey(path)}
              <span class="fennevia-layout-container__placeholder">
                {translate(props.localeId, "customize.emptyPanelDrop")}
              </span>
            {/if}
            {@render renderNodes(node.children, path, node.direction)}
          </div>
        {:else if node.type === "wrapper"}
          <div
            {...layoutGroup(
              props.customizeOpen
                ? translate(props.localeId, "customize.wrapperDropArea", {
                    label: nodeLabel(node),
                  })
                : undefined,
            )}
            class={[
              "fennevia-layout-wrapper",
              {
                "fennevia-layout-wrapper--center": node.kind === "center",
                "fennevia-layout-wrapper--column": direction === "column",
                "fennevia-layout-wrapper--expanded": node.kind === "expanded",
                "fennevia-layout-wrapper--padding": node.kind === "padding",
                "fennevia-layout-wrapper--row": direction === "row",
              },
            ]}
            data-fennevia-layout-drop={dropPreview?.parentKey === pathKey(path)
              ? String(dropPreview.index)
              : undefined}
            data-fennevia-layout-wrapper={node.kind}
            data-fennevia-window-drag-region=""
            ondragover={node.children.length === 0
              ? (event) => handleDragOver(event, path, direction)
              : undefined}
            ondrop={node.children.length === 0
              ? (event) => handleDrop(event, path, direction)
              : undefined}
          >
            {#if props.customizeOpen &&
              node.children.length === 0 &&
              dropPreview?.parentKey !== pathKey(path)}
              <span class="fennevia-layout-container__placeholder">
                {translate(props.localeId, "customize.emptyPanelDrop")}
              </span>
            {/if}
            {@render renderNodes(node.children, path, direction)}
          </div>
        {:else}
          <div
            class="fennevia-layout-node__content"
            data-fennevia-layout-node-content=""
            inert={props.customizeOpen}
          >
            {#if node.projectId}
              <ProjectWidget
                addressPopup={props.addressPopup}
                bookmarks={props.bookmarks}
                browserTools={props.browserTools}
                canEdit={props.state?.snapshot.canEdit ?? false}
                customizeOpen={props.customizeOpen}
                {direction}
                downloads={props.downloads}
                edge={props.edge}
                id={node.projectId}
                localeId={props.localeId}
                navigation={props.navigation}
                onDismiss={props.onDismiss}
                onFatalError={props.onFatalError}
                onOpenAddress={props.onOpenAddress}
                {bookmarksEdge}
                onSetCustomizeOpen={props.onSetCustomizeOpen}
                shell={props.shell}
                tabs={props.tabs}
                widgetStyle={node.style}
                windowControls={props.windowControls}
                windowKind={props.windowKind}
              />
            {:else}
              <FirefoxToolbarWidget
                onFatalError={props.onFatalError}
                customizeOpen={props.customizeOpen}
                edge={props.edge}
                localeId={props.localeId}
                shell={props.shell}
                toolbarWidgets={props.toolbarWidgets}
                widget={node.widget}
              />
            {/if}
          </div>
        {/if}
      </div>
    {/if}
  {/each}
  {@render renderDropSlot(pathKey(parentPath), children.length, direction)}
{/snippet}

<div
  class={[
    "fennevia-layout-surface",
    { "fennevia-layout-surface--column": rootDirection === "column" },
  ]}
>
  <div
    bind:this={root}
    {...layoutGroup(
      props.customizeOpen
        ? translate(props.localeId, "customize.panelLayoutAria", {
            zone: zoneDisplayName(props.localeId, props.edge),
          })
        : undefined,
    )}
    class={[
      "fennevia-composable-layout",
      {
        "fennevia-composable-layout--column": rootDirection === "column",
        "fennevia-composable-layout--row": rootDirection === "row",
      },
    ]}
    data-fennevia-composable-layout={props.edge}
    inert={props.customizeOpen &&
      props.state?.snapshot.layoutState === "reset-required"}
    data-fennevia-layout-drag-active={activeDrag ? true : undefined}
    data-fennevia-focus-fallback=""
    data-fennevia-layout-drop={dropPreview?.parentKey === "root"
      ? String(dropPreview.index)
      : undefined}
    data-fennevia-window-drag-region=""
    ondragleave={handleDragLeave}
    ondragover={(event) =>
      handleDragOver(event, rootDropParentPath, rootDirection)}
    ondrop={(event) => handleDrop(event, rootDropParentPath, rootDirection)}
    tabindex="-1"
  >
    {#if props.customizeOpen &&
      nodes.length === 0 &&
      dropPreview?.parentKey !== "root"}
      <button
        class="fennevia-layout-container__placeholder fennevia-layout-container__placeholder--root"
        data-fennevia-empty-panel-drop-target=""
        onclick={selectEmptyPanel}
        onfocus={selectEmptyPanel}
        type="button"
      >
        {translate(props.localeId, "customize.emptyPanelDrop")}
      </button>
    {/if}
    {@render renderNodes(nodes, [], rootDirection)}
    <output aria-live="polite" class="fennevia-layout-announcement">
      {announcement}
    </output>
  </div>
</div>
