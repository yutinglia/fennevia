<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import { onDestroy, tick, untrack } from "svelte";
  import { fromAction } from "svelte/attachments";

  import type {
    EdgeName,
    EdgeShellController,
  } from "../../../app/edge-surfaces";
  import {
    translate,
    type MessageKey,
    type MessageVars,
  } from "../../../app/i18n";
  import type { FenneviaLocale } from "../../../app/locale-state";
  import {
    TAB_DRAG_MIME_TYPE,
    createBrowserTabsState,
    type BrowserTabsState,
    type BrowserTabsStateAdapter,
    type OpenTabOptions,
    type TabDragSnapshot,
    type TabSharingState,
    type TabSnapshot,
  } from "../../../app/tab-state";
  import {
    findCloseFocusTarget,
    findOpenedTabIds,
    getDisplayTabTitle,
    getTabAccessibleName,
    getTabActionAccessibleName,
    getTabAudioAction,
    getTabStripKeyAction,
    countMultiSelectedTabs,
    hasAccelModifier,
    hasTabDetachIntent,
    isDraggedTabMissing,
    getTabDragIds,
    isTabVisible,
    newTabHighlightDurationMs,
    resolveRovingTabId,
    resolveTabPointerAction,
    resolveExternalTabDragShift,
    resolveTabDragShift,
    tabGroupSizeAtStart,
    type TabDropPreview,
    type TabDragScreenPoint,
    type TabPointerAction,
  } from "../../../app/tab-strip";
  import FirefoxIcon, { type FirefoxIconName } from "../../FirefoxIcon.svelte";
  import { createTabStripLabels } from "../../locale-ui";
  import { isPointInsideElement } from "../../runtime/pointer-geometry";
  import {
    createTabDragGeometry,
    type DropGeometry,
  } from "./tab-drag-geometry";
  import { createTabFocus } from "./tab-focus";
  import { createTabPreviewControls } from "./tab-preview";
  import { createTabDragAutoScroller } from "./tab-drag-autoscroll";
  import TabGroupHeader from "./TabGroupHeader.svelte";

  type Props = Readonly<{
    edge: EdgeName;
    localeId: FenneviaLocale;
    onFatalError: (error: unknown) => void;
    orientation?: "column" | "row";
    shell: EdgeShellController;
    showNewTab?: boolean;
    tabs: BrowserTabsStateAdapter;
  }>;

  type DelayedTimer = {
    id: number;
    view: Window;
  };

  type PointerInteraction = Readonly<{
    clientX: number;
    clientY: number;
  }>;

  const props: Props = $props();
  const t = (key: MessageKey, vars?: MessageVars): string =>
    translate(props.localeId, key, vars);

  let currentTabs: BrowserTabsState = $state.raw(createBrowserTabsState([]));
  let rovingTabId: string | null = $state(null);
  let highlightedTabIds: ReadonlySet<string> = $state.raw(new Set());
  let draggingTabId: string | null = $state(null);
  let draggingGroup = $state(false);
  let previewTabId = $state<string | null>(null);
  const previewControls = createTabPreviewControls({
    get tabs() {
      return props.tabs;
    },
    onFatalError: (error) => props.onFatalError(error),
    setPreviewTabId: (id) => {
      previewTabId = id;
    },
  });
  let sourceDragId: string | null = $state(null);
  let sourceDragOrigin: TabDragScreenPoint | null = null;
  let externalDrag = $state<TabDragSnapshot | null>(null);
  let pendingPointerAction: TabPointerAction | null = null;
  const dragIds = $derived(
    !draggingGroup && draggingTabId
      ? getTabDragIds(currentTabs.tabs, draggingTabId)
      : null,
  );
  const draggingIndex = $derived(
    draggingTabId
      ? currentTabs.tabs.findIndex((tab) => tab.id === draggingTabId)
      : -1,
  );
  const dragCount = $derived(externalDrag?.count ?? dragIds?.size ?? 0);
  let dragTargetIndex: number | null = $state(null);
  let groupTargetId = $state<string | undefined>();
  let createCandidate = $state<string | undefined>();
  let createTarget = $state<string | undefined>();
  let creationDelay: number | null = null;
  let creationTimer: DelayedTimer | undefined;
  let draggedTabSize: number | null = $state(null);
  let draggedTabTranslateY: number | null = $state(null);
  let dropPreview: TabDropPreview = $state(null);
  let dropMarkerTop: number | null = $state(null);
  let pendingPinnedPartitionDragId: string | null = null;
  let reorderAnnouncement = $state("");
  let tabStripElement: HTMLDivElement | undefined = $state();
  let pinnedTabListElement: HTMLDivElement | undefined = $state();
  let regularTabListElement: HTMLDivElement | undefined = $state();
  let highlightTimer: DelayedTimer | undefined;
  let destroyed = false;
  let dragHoldActive = false;
  let dragScroller: ReturnType<typeof createTabDragAutoScroller> | undefined;
  let scrollPreview: Readonly<{
    drag: TabDragSnapshot;
    list: HTMLElement;
    pointer: number;
  }> | null = null;
  const dragGeometry = createTabDragGeometry(() => ({
    draggingGroup,
    horizontal: props.orientation === "row",
    tabs: currentTabs.tabs,
    pinned: pinnedTabListElement,
    regular: regularTabListElement,
  }));

  let tabLabels = $derived(createTabStripLabels(props.localeId));
  const tabCount = $derived(currentTabs.tabs.length);
  const selectedCount = $derived(countMultiSelectedTabs(currentTabs.tabs));
  // Keep the original immutable row references when a sibling changes.
  const pinnedTabEntries = $derived(
    currentTabs.tabs.filter((tab) => tab.pinned),
  );
  const pinnedCount = $derived(pinnedTabEntries.length);
  const regularTabEntries = $derived(
    currentTabs.tabs.filter((tab) => !tab.pinned),
  );
  let externalPreviewTransform = $derived.by(() => {
    if (!externalDrag || dragTargetIndex === null || dropMarkerTop === null) {
      return undefined;
    }
    const partitionEnd = externalDrag.pinned
      ? pinnedTabEntries.length
      : currentTabs.tabs.length;
    const transform = props.orientation === "row" ? "translateX" : "translateY";
    return dragTargetIndex === partitionEnd && partitionEnd > 0
      ? `${transform}(calc(${dropMarkerTop}px + var(--fennevia-space-1)))`
      : `${transform}(${dropMarkerTop}px)`;
  });

  const primaryPointerCoordinate = (event: DragEvent): number =>
    props.orientation === "row" ? event.clientX : event.clientY;

  const dragShift = (tab: TabSnapshot, index: number) => {
    if (draggingGroup || createCandidate) return null;
    if (externalDrag) {
      return tab.pinned === externalDrag.pinned
        ? resolveExternalTabDragShift(currentTabs.tabs, dragTargetIndex, index)
        : null;
    }
    return draggingTabId && dragIds
      ? resolveTabDragShift(
          currentTabs.tabs,
          draggingTabId,
          dragTargetIndex,
          index,
          dragIds,
          draggingIndex,
        )
      : null;
  };

  const groupLabel = (group: NonNullable<TabSnapshot["group"]>) =>
    group.label.trim() || t("tab.groupUnnamed");

  const tabName = (tab: TabSnapshot, index: number) => {
    const parts = [getTabAccessibleName(tab, index, tabCount, tabLabels)];
    if (tab.group)
      parts.push(t("tab.groupLabel", { label: groupLabel(tab.group) }));
    if (tab.split) {
      parts.push(t("tab.splitPosition", { position: tab.split.side + 1 }));
      if (tab.split.active) parts.push(t("tab.splitActive"));
    }
    return parts.join(", ");
  };

  const getAudioIconName = (
    action: "mute" | "resume-media" | "unmute",
  ): FirefoxIconName =>
    action === "unmute"
      ? ("tab-audio-muted" as const)
      : action === "resume-media"
        ? ("tab-audio-blocked" as const)
        : ("tab-audio-playing" as const);

  const getSharingIconName = (sharing: TabSharingState): FirefoxIconName =>
    sharing === "screen" ? ("screen-share" as const) : sharing;

  const reportAsyncError = (work: Promise<unknown>): void => {
    void work.catch(props.onFatalError);
  };

  const getSurfaceRoot = () =>
    tabStripElement?.closest<HTMLElement>("[data-fennevia-surface-root]") ??
    undefined;
  const {
    registerTabButton,
    hasTabFocus,
    focusTab,
    scrollTab,
    cancelDelayedFocus,
    releaseSurfaceFocus,
    restoreFocusAfterClose,
    dispose: disposeFocus,
  } = createTabFocus({
    root: getSurfaceRoot,
    tabs: () => currentTabs.tabs,
    setRoving: (tabId) => (rovingTabId = tabId),
    releaseHolds() {
      props.shell.setFocusHeld(props.edge, false);
      props.shell.releaseKeyboard(props.edge);
    },
    reportAsyncError,
  });

  $effect(() => {
    const initialTabs = props.tabs.snapshot();
    currentTabs = initialTabs;
    rovingTabId = resolveRovingTabId(
      initialTabs.tabs,
      untrack(() => rovingTabId),
    );
    return props.tabs.subscribe((nextState) => {
      if (
        previewTabId &&
        nextState.tabs.find((tab) => tab.selected)?.id !==
          currentTabs.tabs.find((tab) => tab.selected)?.id
      ) {
        previewControls.stop();
      }
      const openedTabIds = findOpenedTabIds(currentTabs.tabs, nextState.tabs);
      // Removing a group heading can swallow dragend even if its representative
      // tab stays open. Recheck the transfer to release every previewing window.
      const sourceDragInvalid =
        sourceDragId !== null &&
        ((draggingGroup && inspectActiveDrag()?.id !== sourceDragId) ||
          isDraggedTabMissing(nextState.tabs, draggingTabId));
      // Only move real keyboard focus when its row disappears into a group.
      // A disclosure button or a control outside the strip retains focus.
      const focusHidden =
        rovingTabId &&
        nextState.tabs.some(
          (tab) => tab.id === rovingTabId && !isTabVisible(tab),
        ) &&
        hasTabFocus(rovingTabId);
      currentTabs = nextState;
      rovingTabId = resolveRovingTabId(nextState.tabs, rovingTabId);
      if (sourceDragInvalid) {
        clearTabDrag();
        reportAsyncError(tick().then(releaseSurfaceFocus));
      } else if (
        sourceDragId &&
        !draggingGroup &&
        nextState.tabs.some(
          (tab) => tab.id === draggingTabId && !isTabVisible(tab),
        )
      ) {
        endSourceDrag(undefined, true);
      } else if (focusHidden) {
        cancelDelayedFocus();
        reportAsyncError(focusTab(rovingTabId));
      }
      if (openedTabIds.length > 0) {
        reportAsyncError(revealOpenedTabs(openedTabIds));
      }
    });
  });

  const cancelHighlight = () => {
    const timer = highlightTimer;
    if (!timer) {
      return;
    }
    highlightTimer = undefined;
    timer.view.clearTimeout(timer.id);
  };

  async function revealOpenedTabs(tabIds: readonly string[]) {
    cancelHighlight();
    const opened = new Set(tabIds);
    highlightedTabIds = opened;
    try {
      props.shell.revealProgrammatically(
        props.edge,
        newTabHighlightDurationMs,
        "new-tab-highlight",
      );
    } catch (error) {
      props.onFatalError(error);
      return;
    }
    await tick();
    // A newer batch may have arrived before this render finished.
    if (destroyed || highlightedTabIds !== opened) return;
    const preferredTabId =
      currentTabs.tabs.find((tab) => tab.selected && opened.has(tab.id))?.id ??
      tabIds.at(-1);
    scrollTab(preferredTabId);
    const view = tabStripElement?.ownerDocument.defaultView;
    if (!view) {
      highlightedTabIds = new Set();
      return;
    }
    const timer: DelayedTimer = { id: 0, view };
    timer.id = view.setTimeout(() => {
      if (highlightTimer !== timer) {
        return;
      }
      highlightTimer = undefined;
      highlightedTabIds = new Set();
    }, newTabHighlightDurationMs);
    highlightTimer = timer;
  }

  const blurOwnedSurfaceControl = () => {
    const surfaceRoot = getSurfaceRoot();
    if (!surfaceRoot) return;
    const activeElement = surfaceRoot.ownerDocument.activeElement;
    if (
      activeElement instanceof HTMLElement &&
      surfaceRoot.contains(activeElement)
    ) {
      activeElement.blur();
    }
    releaseSurfaceFocus();
  };

  const pointerInteractionFromMouseEvent = (
    event: MouseEvent,
  ): PointerInteraction | null => {
    const pointerType = (event as PointerEvent).pointerType;
    if (
      pointerType === "touch" ||
      (event.button !== 0 && event.button !== 1) ||
      (event.button === 0 &&
        event.detail === 0 &&
        event.clientX === 0 &&
        event.clientY === 0) ||
      !Number.isFinite(event.clientX) ||
      !Number.isFinite(event.clientY)
    ) {
      return null;
    }
    return Object.freeze({
      clientX: event.clientX,
      clientY: event.clientY,
    });
  };

  const restorePointerInteractionAfterMutation = async (
    interaction: PointerInteraction,
    releaseIfOutside = true,
  ) => {
    await tick();
    const surfacePanel = tabStripElement?.closest<HTMLElement>(
      `[data-fennevia-edge-panel="${props.edge}"]`,
    );
    if (!surfacePanel?.isConnected) {
      return;
    }
    if (
      !releaseIfOutside ||
      isPointInsideElement(
        surfacePanel,
        interaction.clientX,
        interaction.clientY,
      )
    ) {
      props.shell.setPointerHeld(props.edge, true);
    } else {
      props.shell.releasePointer(props.edge, "inside-window");
    }
    blurOwnedSurfaceControl();
  };

  const selectTab = (
    tabId: string,
    pointerInteraction: PointerInteraction | null = null,
  ) => {
    cancelDelayedFocus();
    rovingTabId = tabId;
    if (pointerInteraction) {
      props.shell.setPointerHeld(props.edge, true);
    }
    props.tabs.select(tabId);
    reportAsyncError(
      pointerInteraction
        ? restorePointerInteractionAfterMutation(pointerInteraction, false)
        : focusTab(tabId),
    );
  };

  const applyTabPointerAction = (
    tab: TabSnapshot,
    action: TabPointerAction,
    pointerInteraction: PointerInteraction | null,
  ) => {
    cancelDelayedFocus();
    rovingTabId = tab.id;
    if (pointerInteraction) {
      props.shell.setPointerHeld(props.edge, true);
    }
    try {
      if (action === "toggle-multi") {
        props.tabs.toggleMultiSelect(tab.id);
      } else if (action === "range") {
        props.tabs.selectRange(tab.id);
      } else if (action === "activate-keep-multi") {
        props.tabs.activateKeepingMultiSelect(tab.id);
      }
    } catch (error) {
      props.onFatalError(error);
      return;
    }
    reportAsyncError(
      pointerInteraction
        ? restorePointerInteractionAfterMutation(pointerInteraction, false)
        : focusTab(tab.id),
    );
  };

  const handleTabPointerDown = (event: PointerEvent, tab: TabSnapshot) => {
    if (event.button !== 0) {
      pendingPointerAction = null;
      return;
    }
    const action = resolveTabPointerAction(event, tab);
    pendingPointerAction = action;
    if (action === "activate") {
      return;
    }
    event.preventDefault();
    applyTabPointerAction(tab, action, pointerInteractionFromMouseEvent(event));
  };

  const handleTabClick = (event: MouseEvent, tab: TabSnapshot) => {
    if (event.button !== 0) {
      return;
    }
    const pending = pendingPointerAction;
    pendingPointerAction = null;
    if (pending && pending !== "activate") {
      return;
    }
    if (resolveTabPointerAction(event, tab) !== "activate") {
      return;
    }
    selectTab(tab.id, pointerInteractionFromMouseEvent(event));
  };

  const openTab = (
    pointerInteraction: PointerInteraction | null = null,
    options: OpenTabOptions = { selected: true },
  ) => {
    cancelDelayedFocus();
    if (pointerInteraction) {
      props.shell.setPointerHeld(props.edge, true);
    }
    const selected = options.selected ?? true;
    const openedTabId = props.tabs.open(
      options.relatedToCurrent === true
        ? { relatedToCurrent: true, selected }
        : { selected },
    );
    reportAsyncError(
      pointerInteraction
        ? restorePointerInteractionAfterMutation(pointerInteraction, false)
        : focusTab(openedTabId),
    );
  };

  const handleNewTabClick = (event: MouseEvent) => {
    if (event.button !== 0) {
      return;
    }
    const relatedToCurrent = event.ctrlKey || event.metaKey;
    openTab(pointerInteractionFromMouseEvent(event), {
      relatedToCurrent,
      selected: !(relatedToCurrent && event.shiftKey),
    });
  };

  const handleNewTabAuxClick = (event: MouseEvent) => {
    if (event.button !== 1) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    openTab(pointerInteractionFromMouseEvent(event), {
      relatedToCurrent: true,
      selected: !event.shiftKey,
    });
  };

  const closeTab = (
    tabId: string,
    pointerInteraction: PointerInteraction | null = null,
  ) => {
    cancelDelayedFocus();
    const focusTarget = findCloseFocusTarget(currentTabs.tabs, tabId);
    rovingTabId = focusTarget;
    if (pointerInteraction) {
      props.shell.setPointerHeld(props.edge, true);
    }
    props.tabs.close(tabId);
    if (pointerInteraction) {
      reportAsyncError(
        restorePointerInteractionAfterMutation(pointerInteraction),
      );
    } else {
      restoreFocusAfterClose(resolveRovingTabId(currentTabs.tabs, focusTarget));
    }
  };

  const togglePinned = (tab: TabSnapshot) => {
    cancelDelayedFocus();
    rovingTabId = tab.id;
    if (tab.pinned) {
      props.tabs.unpin(tab.id);
    } else {
      props.tabs.pin(tab.id);
    }
    reportAsyncError(focusTab(tab.id));
  };

  const changeOrganization = (
    event: MouseEvent,
    tab: TabSnapshot,
    action: "toggleGroup" | "unsplit",
  ) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    cancelDelayedFocus();
    const pointer = pointerInteractionFromMouseEvent(event);
    try {
      props.tabs[action](tab.id);
    } catch (error) {
      props.onFatalError(error);
      return;
    }
    if (pointer) {
      reportAsyncError(restorePointerInteractionAfterMutation(pointer));
    } else if (action === "unsplit") {
      reportAsyncError(focusTab(resolveRovingTabId(currentTabs.tabs, tab.id)));
    }
  };

  const announceTabMove = (tabId: string, targetIndex: number) => {
    const tab = currentTabs.tabs.find((candidate) => candidate.id === tabId);
    if (!tab) {
      return;
    }
    reorderAnnouncement = t("tab.reordered", {
      index: targetIndex + 1,
      title: getDisplayTabTitle(tab, tabLabels),
      total: currentTabs.tabs.length,
    });
  };

  const handleTabKeydown = (event: KeyboardEvent, tabId: string) => {
    const action = getTabStripKeyAction(
      currentTabs.tabs,
      tabId,
      event.key,
      "ltr",
      props.orientation === "row" ? "horizontal" : "vertical",
      event,
    );
    if (!action) {
      // At a partition boundary, do not let Firefox move a different tab.
      if (
        (event.key === "Home" || event.key === "End") &&
        event.shiftKey &&
        !event.altKey &&
        hasAccelModifier(event)
      ) {
        event.preventDefault();
        event.stopPropagation();
      }
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (action.type === "close") {
      closeTab(action.tabId);
      return;
    }
    if (action.type === "select") {
      selectTab(action.tabId);
      return;
    }

    cancelDelayedFocus();
    try {
      if (action.type === "move") {
        props.tabs.move(action.tabId, action.targetIndex);
        announceTabMove(action.tabId, action.targetIndex);
      } else if (action.type === "range") {
        rovingTabId = action.tabId;
        props.tabs.selectRange(action.tabId);
      } else {
        props.tabs.toggleMultiSelect(action.tabId);
      }
    } catch (error) {
      props.onFatalError(error);
      return;
    }
    // Move the group by its first tab, but keep focus on the initiating tab.
    reportAsyncError(
      focusTab(
        action.type === "move"
          ? resolveRovingTabId(currentTabs.tabs, tabId)
          : action.tabId,
      ),
    );
  };

  const handleTabAuxClick = (event: MouseEvent, tabId: string) => {
    if (event.button !== 1) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (
      event.target instanceof Element &&
      event.target.closest(
        'button[data-fennevia-action]:not([data-fennevia-action="close-tab"])',
      )
    ) {
      return;
    }
    closeTab(tabId, pointerInteractionFromMouseEvent(event));
  };

  const editGroup = (event: MouseEvent, memberId: string) => {
    if (
      !event.isTrusted ||
      event.defaultPrevented ||
      event.type !== "contextmenu"
    )
      return;
    event.preventDefault();
    event.stopPropagation();
    cancelDelayedFocus();
    try {
      props.tabs.openGroupEditor(memberId, event.currentTarget);
    } catch (error) {
      props.onFatalError(error);
    }
  };

  const handleTabContextMenu = (event: MouseEvent, tabId: string) => {
    event.preventDefault();
    event.stopPropagation();
    try {
      props.tabs.openContextMenu(tabId, {
        screenX: event.screenX,
        screenY: event.screenY,
      });
    } catch (error) {
      props.onFatalError(error);
    }
  };

  const handleTabAudioAction = (event: MouseEvent, tabId: string) => {
    event.stopPropagation();
    if (event.button !== 0) {
      return;
    }
    cancelDelayedFocus();
    try {
      props.tabs.toggleMute(tabId);
    } catch (error) {
      props.onFatalError(error);
      return;
    }
    reportAsyncError(focusTab(tabId));
  };

  const setDragHold = (active: boolean) => {
    if (active) {
      dragHoldActive = true;
      props.shell.setPointerHeld(props.edge, true);
      return;
    }
    if (!dragHoldActive) {
      return;
    }
    dragHoldActive = false;
    props.shell.setPointerHeld(props.edge, false);
  };

  const clearDropTarget = () => {
    dragScroller?.stop();
    scrollPreview = null;
    updateDropPreview(null);
  };

  function clearTabDrag(retainPointer = false) {
    pendingPinnedPartitionDragId = null;
    draggedTabSize = null;
    draggingTabId = null;
    draggingGroup = false;
    creationDelay = null;
    sourceDragId = null;
    sourceDragOrigin = null;
    externalDrag = null;
    clearDropTarget();
    dragGeometry.clear();
    if (retainPointer) {
      dragHoldActive = false;
      props.shell.setPointerHeld(props.edge, true);
    } else {
      setDragHold(false);
    }
    blurOwnedSurfaceControl();
  }

  const hasTabDragMarker = (transfer: DragEvent["dataTransfer"]): boolean =>
    Boolean(
      transfer && Array.from(transfer.types).includes(TAB_DRAG_MIME_TYPE),
    );

  const inspectActiveDrag = (): TabDragSnapshot | null => {
    try {
      return props.tabs.inspectDrag();
    } catch (error) {
      props.onFatalError(error);
      return null;
    }
  };

  const boundedScreenCoordinate = (coordinate: number): number =>
    Number.isFinite(coordinate)
      ? Math.min(100_000, Math.max(-100_000, coordinate))
      : 0;

  const readDragScreenPoint = (event: DragEvent): TabDragScreenPoint | null =>
    Number.isFinite(event.screenX) && Number.isFinite(event.screenY)
      ? Object.freeze({
          screenX: boundedScreenCoordinate(event.screenX),
          screenY: boundedScreenCoordinate(event.screenY),
        })
      : null;

  const finishOwnedTabDrag = () => {
    clearTabDrag(!destroyed);
    if (destroyed) return;
    reportAsyncError(
      tick().then(() => {
        if (!destroyed) props.shell.setPointerHeld(props.edge, true);
      }),
    );
  };

  const endSourceDrag = (event?: DragEvent, cancelled = false) => {
    const dragId = sourceDragId;
    if (!dragId) {
      return;
    }
    const firefoxTransfer = event?.dataTransfer as
      | (NonNullable<DragEvent["dataTransfer"]> & {
          mozUserCancelled?: boolean;
        })
      | null
      | undefined;
    const terminalPoint = event ? readDragScreenPoint(event) : null;
    try {
      props.tabs.endDrag(dragId, {
        cancelled:
          cancelled ||
          !hasTabDetachIntent(sourceDragOrigin, terminalPoint) ||
          firefoxTransfer?.mozUserCancelled === true,
        screenX: boundedScreenCoordinate(event?.screenX ?? 0),
        screenY: boundedScreenCoordinate(event?.screenY ?? 0),
      });
    } catch (error) {
      props.onFatalError(error);
    } finally {
      finishOwnedTabDrag();
    }
  };

  const handleTabDragStart = (
    event: DragEvent,
    tabId: string,
    wholeGroup = false,
  ) => {
    const transfer = event.dataTransfer;
    if (!transfer) {
      event.preventDefault();
      return;
    }

    let dragId: string | null = null;
    try {
      const startedDragId = props.tabs.beginDrag(tabId, wholeGroup);
      dragId = startedDragId;
      transfer.effectAllowed = "move";
      transfer.clearData();
      transfer.setData(TAB_DRAG_MIME_TYPE, "1");
      sourceDragId = startedDragId;
      sourceDragOrigin = readDragScreenPoint(event);
      draggingTabId = tabId;
      draggingGroup = wholeGroup;
      creationDelay = wholeGroup ? null : props.tabs.groupCreationDelay();
      externalDrag = null;
      clearDropTarget();
      const dragImage =
        event.currentTarget instanceof HTMLElement
          ? wholeGroup
            ? event.currentTarget
            : event.currentTarget.closest<HTMLElement>(
                "[data-fennevia-tab-item]",
              )
          : null;
      if (dragImage instanceof HTMLElement) {
        const bounds = dragImage.getBoundingClientRect();
        draggedTabSize =
          props.orientation === "row" ? bounds.width : bounds.height;
        transfer.setDragImage(
          dragImage,
          Math.min(bounds.width, Math.max(0, event.clientX - bounds.left)),
          Math.min(bounds.height, Math.max(0, event.clientY - bounds.top)),
        );
        const list = dragImage.closest<HTMLElement>("[data-fennevia-tab-list]");
        if (list) {
          dragGeometry.capture(list, startedDragId, {
            pointer: primaryPointerCoordinate(event),
            tabId,
          });
          if (dragCount > 1 || wholeGroup)
            reportAsyncError(
              tick().then(() => {
                if (
                  sourceDragId !== startedDragId ||
                  draggingTabId !== tabId ||
                  !list.isConnected
                ) {
                  return;
                }
                dragGeometry.capture(list, startedDragId, {
                  pointer: primaryPointerCoordinate(event),
                  preservePointerOffset: true,
                  tabId,
                });
              }),
            );
        }
      }
      setDragHold(true);
      blurOwnedSurfaceControl();
    } catch (error) {
      event.preventDefault();
      if (dragId) {
        try {
          props.tabs.endDrag(dragId, {
            cancelled: true,
            screenX: 0,
            screenY: 0,
          });
        } catch (cleanupError) {
          props.onFatalError(cleanupError);
        }
      }
      clearTabDrag();
      props.onFatalError(error);
    }
  };

  // Firefox's creation preference controls the dwell. A quick drop on the
  // same row still sorts. Never arm a different target without a fresh dwell.
  const trackCreation = (id?: string) => {
    if (id === createCandidate) return;
    if (creationTimer) creationTimer.view.clearTimeout(creationTimer.id);
    creationTimer = undefined;
    createTarget = createCandidate = undefined;
    const view = tabStripElement?.ownerDocument.defaultView;
    if (!id || !view || creationDelay === null || !sourceDragId) return;
    createCandidate = id;
    const timer = view.setTimeout(() => {
      creationTimer = undefined;
      if (!destroyed && createCandidate === id && sourceDragId)
        createTarget = id;
    }, creationDelay);
    creationTimer = { view, id: timer };
  };

  const updateDropPreview = (result: DropGeometry | null) => {
    trackCreation(result?.createTargetId);
    dragTargetIndex = result?.targetIndex ?? null;
    groupTargetId = result?.groupTargetId;
    draggedTabTranslateY = result?.translation ?? null;
    dropPreview = result?.preview ?? null;
    dropMarkerTop = result?.marker ?? null;
  };

  const deferEmptyPinnedPartitionPreview = (
    list: HTMLElement,
    drag: TabDragSnapshot,
  ): boolean => {
    if (
      drag.source !== "other-window" ||
      !drag.pinned ||
      pinnedTabEntries.length > 0 ||
      pinnedTabListElement
    ) {
      return false;
    }
    if (pendingPinnedPartitionDragId === drag.id) {
      return true;
    }
    pendingPinnedPartitionDragId = drag.id;
    reportAsyncError(
      tick().then(() => {
        if (pendingPinnedPartitionDragId !== drag.id) {
          return;
        }
        pendingPinnedPartitionDragId = null;
        if (externalDrag?.id !== drag.id || !list.isConnected) {
          return;
        }
        dragGeometry.clear();
        const preview = dragGeometry.resolve(list, drag, null);
        if (preview) updateDropPreview(preview);
        else clearDropTarget();
      }),
    );
    return true;
  };

  const holdExternalDrag = (drag: TabDragSnapshot): boolean => {
    if (drag.source !== "other-window") {
      return false;
    }
    if (externalDrag?.id !== drag.id) {
      previewControls.stop();
      clearDropTarget();
      dragGeometry.clear();
      externalDrag = drag;
    }
    setDragHold(true);
    return true;
  };

  const previewExternalDragAtEnd = (drag: TabDragSnapshot): void => {
    if (drag.source !== "other-window") {
      clearDropTarget();
      return;
    }
    const list = tabStripElement?.querySelector<HTMLElement>(
      "[data-fennevia-tab-list]",
    );
    if (list && deferEmptyPinnedPartitionPreview(list, drag)) {
      return;
    }
    const preview = list && dragGeometry.resolve(list, drag, null);
    if (preview) updateDropPreview(preview);
    else clearDropTarget();
  };

  const renderTabDropAtPointer = (
    drag: TabDragSnapshot,
    list: HTMLElement,
    pointer: number,
  ) => {
    if (deferEmptyPinnedPartitionPreview(list, drag)) {
      return;
    }
    if (
      drag.source === "same-window" &&
      draggingTabId &&
      dragCount > 1 &&
      draggedTabTranslateY === null
    ) {
      dragGeometry.capture(list, drag.id, {
        pointer,
        preservePointerOffset: true,
        tabId: draggingTabId,
      });
    }
    updateDropPreview(dragGeometry.resolve(list, drag, draggingTabId, pointer));
  };

  const refreshScrolledDropPreview = () => {
    if (!scrollPreview) return;
    const { drag, list, pointer } = scrollPreview;
    if (!list.isConnected || inspectActiveDrag()?.id !== drag.id) {
      clearDropTarget();
      return;
    }
    renderTabDropAtPointer(drag, list, pointer);
  };

  const updateTabDropAtPointer = (event: DragEvent, list: HTMLElement) => {
    if (!hasTabDragMarker(event.dataTransfer)) return;
    const drag = inspectActiveDrag();
    if (!drag) {
      clearDropTarget();
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
    setDragHold(true);
    holdExternalDrag(drag);
    const partition = drag.pinned
      ? pinnedTabListElement
      : regularTabListElement;
    if (partition) {
      dragScroller?.update(
        {
          element: partition,
          horizontal: props.orientation === "row",
          itemSize: dragGeometry.itemSize(partition, drag.pinned),
          dragId: drag.id,
        },
        { clientX: event.clientX, clientY: event.clientY },
      );
    }
    scrollPreview = { drag, list, pointer: primaryPointerCoordinate(event) };
    renderTabDropAtPointer(drag, list, scrollPreview.pointer);
  };

  const handleTabListDragOver = (event: DragEvent) => {
    const list = event.currentTarget;
    if (!(list instanceof HTMLElement)) {
      clearDropTarget();
      return;
    }
    updateTabDropAtPointer(event, list);
  };

  const handleTabDropZoneDragOver = (event: DragEvent) => {
    const dropZone = event.currentTarget;
    const list =
      dropZone instanceof HTMLElement
        ? dropZone.querySelector<HTMLElement>("[data-fennevia-tab-list]")
        : null;
    if (!list) {
      clearDropTarget();
      return;
    }
    updateTabDropAtPointer(event, list);
  };

  const handleTabListDragLeave = (event: DragEvent) => {
    const list = event.currentTarget;
    const nextTarget = event.relatedTarget;
    if (
      list instanceof HTMLElement &&
      nextTarget instanceof Node &&
      list.contains(nextTarget)
    ) {
      return;
    }
    clearDropTarget();
  };

  const dropTabAtPointer = (event: DragEvent, list: HTMLElement) => {
    if (!hasTabDragMarker(event.dataTransfer)) {
      return;
    }
    const drag = inspectActiveDrag();
    if (!drag) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const target = dragGeometry.resolve(
      list,
      drag,
      draggingTabId,
      primaryPointerCoordinate(event),
    );
    const create =
      createTarget && target?.createTargetId === createTarget
        ? createTarget
        : undefined;
    const destination =
      create ?? target?.groupTargetId ?? target?.targetIndex ?? null;
    if (destination === null) {
      clearDropTarget();
      if (drag.source === "same-window") {
        endSourceDrag(undefined, true);
      } else {
        finishOwnedTabDrag();
      }
      return;
    }
    try {
      const result = create
        ? props.tabs.dropInGroup(create, "create")
        : typeof destination === "string"
          ? props.tabs.dropInGroup(destination)
          : props.tabs.dropDrag(destination);
      finishOwnedTabDrag();
      announceTabMove(result.tabId, result.index);
    } catch (error) {
      if (drag.source === "same-window") {
        endSourceDrag(undefined, true);
      } else {
        finishOwnedTabDrag();
      }
      props.onFatalError(error);
    }
  };

  const handleTabListDrop = (event: DragEvent) => {
    const list = event.currentTarget;
    if (!(list instanceof HTMLElement)) {
      return;
    }
    dropTabAtPointer(event, list);
  };

  const handleTabDropZoneDrop = (event: DragEvent) => {
    const dropZone = event.currentTarget;
    const list =
      dropZone instanceof HTMLElement
        ? dropZone.querySelector<HTMLElement>("[data-fennevia-tab-list]")
        : null;
    if (list) {
      dropTabAtPointer(event, list);
    }
  };

  const manageTabDragWindow = (node: HTMLElement) => {
    const view = node.ownerDocument.defaultView;
    if (!view) {
      return {};
    }
    // The source can finish after passing through this window without a
    // matching drop, dragleave or dragend on the target.
    const unsubscribeDragEnd = props.tabs.subscribeDragEnd((id) => {
      if (externalDrag?.id === id) clearTabDrag();
    });
    dragScroller = createTabDragAutoScroller({
      root: node,
      isActive: (dragId) => inspectActiveDrag()?.id === dragId,
      onScroll: refreshScrolledDropPreview,
      onError: props.onFatalError,
    });
    const stopDragScroll = () => {
      dragScroller?.stop();
      trackCreation();
      scrollPreview = null;
    };
    const isInsideProjectFrame = (event: DragEvent): boolean =>
      event
        .composedPath()
        .some(
          (target) =>
            target instanceof Element &&
            (target.id === "fennevia-shell-frame-host" ||
              target.closest("#fennevia-shell-frame-host") !== null),
        );
    const isInsideTabDropZone = (event: DragEvent): boolean =>
      event
        .composedPath()
        .some(
          (target) =>
            target instanceof Element &&
            target.closest("[data-fennevia-tab-drop-zone]") !== null,
        );

    const handleWindowDragEnter = (event: DragEvent) => {
      if (!hasTabDragMarker(event.dataTransfer)) {
        return;
      }
      const drag = inspectActiveDrag();
      if (!drag || !holdExternalDrag(drag)) {
        return;
      }
      if (!isInsideProjectFrame(event)) {
        stopDragScroll();
        previewExternalDragAtEnd(drag);
      }
    };

    const handleWindowDragOver = (event: DragEvent) => {
      if (!hasTabDragMarker(event.dataTransfer)) {
        return;
      }
      const drag = inspectActiveDrag();
      if (!drag) {
        return;
      }
      holdExternalDrag(drag);
      if (isInsideProjectFrame(event)) {
        if (isInsideTabDropZone(event)) {
          setDragHold(true);
        } else {
          clearDropTarget();
        }
        return;
      }
      stopDragScroll();
      if (drag.source === "same-window") {
        clearDropTarget();
      } else {
        previewExternalDragAtEnd(drag);
      }
      event.preventDefault();
      event.stopPropagation();
      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = "move";
      }
    };

    const handleWindowDragLeave = (event: DragEvent) => {
      if (event.relatedTarget === null) stopDragScroll();
      if (!externalDrag || event.relatedTarget !== null) {
        return;
      }
      clearTabDrag();
    };

    const handleWindowDrop = (event: DragEvent) => {
      if (
        isInsideProjectFrame(event) ||
        !hasTabDragMarker(event.dataTransfer)
      ) {
        return;
      }
      const drag = inspectActiveDrag();
      if (!drag) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      if (drag.source === "same-window") {
        clearDropTarget();
        return;
      }
      try {
        const result = props.tabs.dropDrag(
          drag.pinned ? pinnedTabEntries.length : currentTabs.tabs.length,
        );
        clearTabDrag();
        announceTabMove(result.tabId, result.index);
      } catch (error) {
        clearTabDrag();
        props.onFatalError(error);
      }
    };

    const handleWindowDragEnd = (event: DragEvent) => {
      if (sourceDragId) {
        endSourceDrag(event);
      } else if (externalDrag) {
        clearTabDrag();
      }
    };

    view.addEventListener("dragenter", handleWindowDragEnter, true);
    view.addEventListener("dragover", handleWindowDragOver, true);
    view.addEventListener("dragleave", handleWindowDragLeave, true);
    view.addEventListener("drop", handleWindowDrop, true);
    view.addEventListener("dragend", handleWindowDragEnd, true);
    view.addEventListener("blur", stopDragScroll);
    node.addEventListener("scroll", refreshScrolledDropPreview, true);
    return {
      destroy() {
        unsubscribeDragEnd();
        stopDragScroll();
        dragScroller = undefined;
        view.removeEventListener("dragenter", handleWindowDragEnter, true);
        view.removeEventListener("dragover", handleWindowDragOver, true);
        view.removeEventListener("dragleave", handleWindowDragLeave, true);
        view.removeEventListener("drop", handleWindowDrop, true);
        view.removeEventListener("dragend", handleWindowDragEnd, true);
        view.removeEventListener("blur", stopDragScroll);
        node.removeEventListener("scroll", refreshScrolledDropPreview, true);
      },
    };
  };

  const setFaviconSource = (node: HTMLImageElement, source?: string) => {
    const assign = (nextSource?: string) => {
      node.hidden = true;
      node.removeAttribute("src");
      if (nextSource) node.src = nextSource;
    };
    node.onload = () => {
      node.hidden = false;
    };
    node.onerror = () => {
      node.hidden = true;
      node.removeAttribute("src");
    };
    assign(source);
    return {
      destroy() {
        node.onload = null;
        node.onerror = null;
        node.hidden = true;
        node.removeAttribute("src");
      },
      update: assign,
    };
  };

  const preventMiddleAutoscroll = (event: MouseEvent) => {
    if (event.button === 1) {
      event.preventDefault();
    }
  };

  const handleFocusOut = (event: FocusEvent) => {
    const surfaceRoot = getSurfaceRoot();
    const nextTarget = event.relatedTarget;
    if (
      surfaceRoot &&
      (!(nextTarget instanceof Node) || !surfaceRoot.contains(nextTarget))
    ) {
      rovingTabId = resolveRovingTabId(currentTabs.tabs);
    }
  };

  onDestroy(() => {
    destroyed = true;
    cancelDelayedFocus();
    cancelHighlight();
    highlightedTabIds = new Set();
    reorderAnnouncement = "";
    try {
      if (sourceDragId) endSourceDrag(undefined, true);
      else clearTabDrag();
    } finally {
      disposeFocus();
    }
  });
</script>

<div class="fennevia-tabs-summary">
  <span>{t("tab.openHeading")}</span>
  <output
    aria-label={t("tab.openCount", { count: currentTabs.tabs.length })}
    data-fennevia-tab-count=""
  >
    {currentTabs.tabs.length}
  </output>
</div>

<div
  {@attach fromAction(manageTabDragWindow)}
  {@attach previewControls.attach}
  bind:this={tabStripElement}
  class={[
    "fennevia-tab-strip",
    { "fennevia-tab-strip--horizontal": props.orientation === "row" },
  ]}
  data-fennevia-orientation={props.orientation === "row"
    ? "horizontal"
    : "vertical"}
  data-fennevia-tab-drop-zone=""
  ondragleave={handleTabListDragLeave}
  ondragover={handleTabDropZoneDragOver}
  ondrop={handleTabDropZoneDrop}
  onfocusout={handleFocusOut}
  role="presentation"
>
  <div
    aria-label={t("tab.openHeading")}
    aria-multiselectable="true"
    aria-orientation={props.orientation === "row" ? "horizontal" : "vertical"}
    class="fennevia-tab-strip__list"
    data-fennevia-drag-active={sourceDragId !== null || externalDrag !== null}
    data-fennevia-tab-list=""
    ondragleave={handleTabListDragLeave}
    ondragover={handleTabListDragOver}
    ondrop={handleTabListDrop}
    role="tablist"
    style:--fennevia-tab-drag-size={draggedTabSize === null
      ? undefined
      : `${draggedTabSize}px`}
    tabindex="-1"
  >
    {#snippet renderTab(tab: TabSnapshot, index: number)}
      {const audioAction = $derived(getTabAudioAction(tab))}
      {const isDraggedTab = $derived(dragIds?.has(tab.id) === true)}
      {const isDragHandle = $derived(
        !draggingGroup && tab.id === draggingTabId,
      )}
      {const isCollapsedMember = $derived(isDraggedTab && !isDragHandle)}
      <!-- Skip DOM updates on rows whose position and target stay unchanged. -->
      {const shift = $derived(dragShift(tab, index))}
      {const grouping = $derived(createTarget === tab.id)}
      {const dropPosition = $derived(
        !createTarget && dropPreview?.index === index
          ? dropPreview.position
          : undefined,
      )}
      <div
        class="fennevia-tab-strip__item"
        data-fennevia-attention={tab.attention === true}
        data-fennevia-audio={tab.audio}
        data-fennevia-container-color={tab.container?.color}
        data-fennevia-drag-collapsed={isCollapsedMember ? true : undefined}
        data-fennevia-drag-following={isDragHandle &&
          draggedTabTranslateY !== null}
        data-fennevia-drag-stack={isDragHandle &&
        dragCount > 1 &&
        draggedTabTranslateY !== null
          ? true
          : undefined}
        data-fennevia-dragging={isDraggedTab}
        data-fennevia-drag-shift={shift}
        data-fennevia-create-group={grouping || undefined}
        data-fennevia-drop-preview={dropPosition}
        data-fennevia-group-color={tab.group?.color}
        data-fennevia-just-opened={highlightedTabIds.has(tab.id)}
        data-fennevia-loading={tab.loading}
        data-fennevia-picture-in-picture={tab.pictureInPicture === true}
        data-fennevia-multiselected={tab.multiselected === true}
        data-fennevia-pinned={tab.pinned}
        data-fennevia-selected={tab.selected}
        data-fennevia-split-active={tab.split?.active}
        data-fennevia-split-position={tab.split
          ? tab.split.side + 1
          : undefined}
        data-fennevia-tab-item=""
        onauxclick={(event) => handleTabAuxClick(event, tab.id)}
        oncontextmenu={(event) => handleTabContextMenu(event, tab.id)}
        onmousedown={preventMiddleAutoscroll}
        role="presentation"
        style:transform={isDragHandle && draggedTabTranslateY !== null
          ? `${props.orientation === "row" ? "translateX" : "translateY"}(${draggedTabTranslateY}px)`
          : undefined}
      >
        {#if tab.container}
          <span
            aria-hidden="true"
            class="fennevia-tab-strip__container-bar"
            data-fennevia-container-bar={tab.container.color}
          ></span>
        {/if}
        <button
          {@attach fromAction(registerTabButton, () => tab.id)}
          {@attach fromAction(previewControls.registerTabButton, () => tab.id)}
          aria-busy={tab.loading}
          aria-keyshortcuts={props.orientation === "row"
            ? "Control+Shift+ArrowLeft Control+Shift+ArrowRight Control+Shift+Home Control+Shift+End"
            : "Control+Shift+ArrowUp Control+Shift+ArrowDown Control+Shift+Home Control+Shift+End"}
          aria-label={tabName(tab, index)}
          aria-selected={tab.selected || tab.multiselected === true}
          class="fennevia-tab-strip__tab"
          data-fennevia-tab=""
          draggable="true"
          onclick={(event) => handleTabClick(event, tab)}
          ondragstart={(event) => handleTabDragStart(event, tab.id)}
          onfocus={() => (rovingTabId = tab.id)}
          onkeydown={(event) => handleTabKeydown(event, tab.id)}
          onpointerdown={(event) => handleTabPointerDown(event, tab)}
          role="tab"
          tabindex={rovingTabId === tab.id ? 0 : -1}
          title={previewTabId === tab.id
            ? undefined
            : getDisplayTabTitle(tab, tabLabels)}
          type="button"
        >
          <span class="fennevia-tab-strip__visual" aria-hidden="true">
            {#if tab.faviconUrl}
              <img
                {@attach fromAction(setFaviconSource, () => tab.faviconUrl)}
                alt=""
                class="fennevia-tab-strip__favicon"
                decoding="async"
                draggable="false"
                referrerpolicy="no-referrer"
              >
            {/if}
            <span class="fennevia-tab-strip__fallback">
              <FirefoxIcon name="tab" />
            </span>
            {#if tab.loading}
              <span class="fennevia-tab-strip__loading">
                <FirefoxIcon name="loading" />
              </span>
            {/if}
          </span>
          <span class="fennevia-tab-strip__title" dir="auto">
            {getDisplayTabTitle(tab, tabLabels)}
          </span>
          {#if tab.crashed || tab.sharing || tab.pictureInPicture}
            <span class="fennevia-tab-strip__statuses" aria-hidden="true">
              {#if tab.crashed}
                <span
                  class="fennevia-tab-strip__status"
                  data-fennevia-tab-status="crashed"
                >
                  <FirefoxIcon name="crashed" />
                </span>
              {/if}
              {#if tab.sharing}
                <span
                  class="fennevia-tab-strip__status"
                  data-fennevia-tab-status={tab.sharing}
                >
                  <FirefoxIcon name={getSharingIconName(tab.sharing)} />
                </span>
              {/if}
              {#if tab.pictureInPicture}
                <span
                  class="fennevia-tab-strip__status"
                  data-fennevia-tab-status="picture-in-picture"
                >
                  <FirefoxIcon name="picture-in-picture" />
                </span>
              {/if}
            </span>
          {/if}
        </button>

        {#if tab.split?.canUnsplit}
          <button
            aria-label={`${t("tab.unsplit")}, ${getDisplayTabTitle(tab, tabLabels)}`}
            class="fennevia-control fennevia-tab-strip__split"
            data-fennevia-action="unsplit-tab"
            onclick={(event) => changeOrganization(event, tab, "unsplit")}
            tabindex={rovingTabId === tab.id ? 0 : -1}
            title={t("tab.unsplit")}
            type="button"
          ></button>
        {:else if tab.split}
          <span aria-hidden="true" class="fennevia-tab-strip__split"></span>
        {/if}

        {#if audioAction}
          <button
            aria-label={getTabActionAccessibleName(audioAction, tab, tabLabels)}
            class="fennevia-control fennevia-tab-strip__action"
            data-fennevia-action="toggle-mute"
            onclick={(event) => handleTabAudioAction(event, tab.id)}
            tabindex={rovingTabId === tab.id ? 0 : -1}
            title={getTabActionAccessibleName(audioAction, tab, tabLabels)}
            type="button"
          >
            <FirefoxIcon name={getAudioIconName(audioAction)} />
          </button>
        {/if}

        <button
          aria-label={getTabActionAccessibleName(
            tab.pinned ? "unpin" : "pin",
            tab,
            tabLabels,
          )}
          aria-pressed={tab.pinned}
          class="fennevia-control fennevia-tab-strip__action"
          data-fennevia-action={tab.pinned ? "unpin-tab" : "pin-tab"}
          onclick={(event) => {
            event.stopPropagation();
            if (event.button !== 0) {
              return;
            }
            togglePinned(tab);
          }}
          tabindex={rovingTabId === tab.id ? 0 : -1}
          title={tab.pinned ? t("tab.unpinTab") : t("tab.pinTab")}
          type="button"
        >
          <FirefoxIcon name="pin" />
        </button>

        <button
          aria-label={getTabActionAccessibleName(
            "close",
            tab,
            tabLabels,
            tab.multiselected === true ? selectedCount : 1,
          )}
          class="fennevia-control fennevia-tab-strip__action"
          data-fennevia-action="close-tab"
          onclick={(event) => {
            event.stopPropagation();
            if (event.button !== 0) {
              return;
            }
            closeTab(tab.id, pointerInteractionFromMouseEvent(event));
          }}
          tabindex={rovingTabId === tab.id ? 0 : -1}
          title={t("tab.closeTab")}
          type="button"
        >
          <FirefoxIcon name="tab-close" />
        </button>
      </div>
    {/snippet}

    {#snippet renderEntry(tab: TabSnapshot, index: number)}
      {const count = $derived(
        tab.group ? tabGroupSizeAtStart(currentTabs.tabs, index) : 0,
      )}
      {#if tab.group && count}
        <TabGroupHeader
          {count}
          tabs={currentTabs.tabs.slice(index, index + count)}
          dragActive={!!(draggingTabId || externalDrag)}
          dropTarget={groupTargetId === tab.id}
          shift={dragShift(tab, index)}
          group={tab.group}
          label={groupLabel(tab.group)}
          localeId={props.localeId}
          onEdit={(event) => editGroup(event, tab.id)}
          onDragStart={(event) => handleTabDragStart(event, tab.id, true)}
          onSelect={(id, event) =>
            selectTab(id, pointerInteractionFromMouseEvent(event))}
          onToggle={(event) => changeOrganization(event, tab, "toggleGroup")}
        />
      {/if}
      {#if isTabVisible(tab)}
        {@render renderTab(tab, index)}
      {/if}
    {/snippet}

    {#if pinnedTabEntries.length > 0 || externalDrag?.pinned === true}
      <div
        aria-label={t("tab.pinnedCount", {
          count: pinnedTabEntries.length,
        })}
        class="fennevia-tab-strip__pinned-section"
        data-fennevia-tab-pinned-section=""
        role="group"
      >
        <div class="fennevia-tab-strip__pinned-heading">
          <span>{t("tab.pinned")}</span>
          <span aria-hidden="true" class="fennevia-tab-strip__pinned-count">
            {pinnedTabEntries.length}
          </span>
        </div>
        <div
          bind:this={pinnedTabListElement}
          class="fennevia-tab-strip__partition fennevia-tab-strip__partition--pinned"
          data-fennevia-tab-partition="pinned"
          role="presentation"
        >
          {#each pinnedTabEntries as tab, index (tab.id)}
            {@render renderEntry(tab, index)}
          {/each}
          {#if externalDrag?.pinned === true && dragTargetIndex !== null}
            <span
              aria-hidden="true"
              class="fennevia-tab-strip__external-drop-slot"
              data-fennevia-external-drop-slot="pinned"
            ></span>
          {/if}
        </div>
      </div>
      <span
        aria-hidden="true"
        class="fennevia-tab-strip__partition-divider"
        data-fennevia-tab-partition-divider=""
      ></span>
    {/if}

    <div
      bind:this={regularTabListElement}
      class="fennevia-tab-strip__partition fennevia-tab-strip__partition--regular"
      data-fennevia-tab-partition="regular"
      role="presentation"
    >
      {#each regularTabEntries as tab, index (tab.id)}
        {@render renderEntry(tab, pinnedCount + index)}
      {/each}
      {#if externalDrag?.pinned === false && dragTargetIndex !== null}
        <span
          aria-hidden="true"
          class="fennevia-tab-strip__external-drop-slot"
          data-fennevia-external-drop-slot="regular"
        ></span>
      {/if}
    </div>

    {#if externalDrag && externalPreviewTransform}
      <span
        aria-hidden="true"
        class="fennevia-tab-strip__external-preview"
        data-fennevia-external-preview=""
        data-fennevia-pinned={externalDrag.pinned}
        style:transform={externalPreviewTransform}
      >
        <span class="fennevia-tab-strip__visual">
          <span class="fennevia-tab-strip__fallback">
            <FirefoxIcon name="tab" />
          </span>
        </span>
        <span class="fennevia-tab-strip__title">{t("tab.dragPreview")}</span>
      </span>
    {/if}

    {#if dropMarkerTop !== null && !createTarget}
      <span
        aria-hidden="true"
        class="fennevia-tab-strip__drop-indicator"
        data-fennevia-drop-preview={dropPreview?.position ?? "before"}
        style:inset-block-start={props.orientation === "column"
          ? `${dropMarkerTop}px`
          : undefined}
        style:inset-inline-start={props.orientation === "row"
          ? `${dropMarkerTop}px`
          : undefined}
      ></span>
    {/if}
  </div>

  {#if sourceDragId !== null || externalDrag !== null}
    <div
      aria-hidden="true"
      class="fennevia-tab-strip__drag-receiver"
      data-fennevia-tab-drag-receiver=""
    ></div>
  {/if}

  <output
    aria-atomic="true"
    aria-live="polite"
    class="fennevia-tab-strip__announcement"
  >
    {reorderAnnouncement}
  </output>

  {#if props.showNewTab !== false}
    <button
      aria-label={t("tab.newTabAria")}
      class="fennevia-control fennevia-tab-strip__new"
      data-fennevia-action="new-tab"
      onauxclick={handleNewTabAuxClick}
      onclick={handleNewTabClick}
      onmousedown={preventMiddleAutoscroll}
      title={t("tab.newTab")}
      type="button"
    >
      <span aria-hidden="true"><FirefoxIcon name="plus" /></span>
      <span>{t("tab.newTab")}</span>
    </button>
  {/if}
</div>
