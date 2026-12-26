export const maximumTabTitleLength = 256;
export const maximumContainerLabelLength = 80;
export const maximumTabGroupLabelLength = 80;
export const TAB_DRAG_MIME_TYPE = "application/x-fennevia-tab-transfer";

export const tabAudioStates = Object.freeze([
  "playing",
  "muted",
  "blocked",
] as const);
export type TabAudioState = (typeof tabAudioStates)[number];

export const tabSharingStates = Object.freeze([
  "camera",
  "microphone",
  "screen",
] as const);
export type TabSharingState = (typeof tabSharingStates)[number];

export const tabContainerColors = Object.freeze([
  "blue",
  "cyan",
  "gray",
  "green",
  "orange",
  "pink",
  "purple",
  "red",
  "violet",
  "yellow",
] as const);
export type TabContainerColor = (typeof tabContainerColors)[number];

export const tabGroupColors = Object.freeze([
  "blue",
  "purple",
  "cyan",
  "orange",
  "yellow",
  "pink",
  "green",
  "gray",
  "red",
] as const);
export type TabGroupColor = (typeof tabGroupColors)[number];
const groupColors = new Set<string>(tabGroupColors);

export function isTabGroupColor(value: unknown): value is TabGroupColor {
  return typeof value === "string" && groupColors.has(value);
}

export type TabGroupSnapshot = Readonly<{
  id: string;
  label: string;
  color: TabGroupColor;
  collapsed: boolean;
  visible: boolean;
  canToggle: boolean;
  canEdit: boolean;
  canAdd: boolean;
  canMove?: true;
}>;

export type TabSplitSnapshot = Readonly<{
  id: string;
  side: 0 | 1;
  active: boolean;
  canUnsplit: boolean;
}>;

const tabAudioStateSet = new Set<string>(tabAudioStates);
const tabContainerColorSet = new Set<string>(tabContainerColors);
const tabSharingStateSet = new Set<string>(tabSharingStates);

export type TabContainerSnapshot = Readonly<{
  color: TabContainerColor;
  label: string;
}>;

export type TabSnapshot = Readonly<{
  attention?: boolean;
  audio?: TabAudioState;
  container?: TabContainerSnapshot;
  crashed?: boolean;
  faviconUrl?: string;
  group?: TabGroupSnapshot;
  id: string;
  loading: boolean;
  multiselected?: boolean;
  pictureInPicture?: boolean;
  pinned: boolean;
  selected: boolean;
  sharing?: TabSharingState;
  split?: TabSplitSnapshot;
  title: string;
}>;

export type TabSnapshotEvent = Readonly<{
  revision: number;
  tabs: readonly TabSnapshot[];
  type: "snapshot";
}>;

export type TabContextMenuEvent = Readonly<{
  open: boolean;
  type: "context-menu";
}>;

export type TabStateEvent =
  | TabContextMenuEvent
  | TabSnapshotEvent
  | Readonly<{ type: "drag-ended"; id: string }>;

export type OpenTabOptions = Readonly<{
  relatedToCurrent?: boolean;
  selected?: boolean;
}>;

export type TabContextMenuPoint = Readonly<{
  screenX: number;
  screenY: number;
}>;

export type TabDragSnapshot = Readonly<{
  count: number;
  id: string;
  pinned: boolean;
  source: "other-window" | "same-window";
}>;

export type TabDragDropResult = Readonly<{
  index: number;
  kind: "adopted" | "moved";
  tabId: string;
}>;

export type TabDragEndOptions = Readonly<{
  cancelled: boolean;
  screenX: number;
  screenY: number;
}>;

export const tabDragEndResults = Object.freeze([
  "blocked",
  "cancelled",
  "consumed",
  "detached",
  "unchanged",
] as const);
export type TabDragEndResult = (typeof tabDragEndResults)[number];

const tabDragEndResultSet = new Set<string>(tabDragEndResults);

type TabActions = Readonly<{
  activateKeepingMultiSelect: (tabId: string) => void;
  beginDrag: (tabId: string, wholeGroup?: boolean) => string;
  clearMultiSelect: () => void;
  close: (tabId: string) => void;
  dropDrag: (index: number) => TabDragDropResult;
  dropInGroup: (
    memberId: string,
    mode?: "join" | "create",
  ) => TabDragDropResult;
  endDrag: (dragId: string, options: TabDragEndOptions) => TabDragEndResult;
  groupCreationDelay: () => number | null;
  previewTab: (tabId: string, host: unknown) => boolean;
  stopPreview: (host?: unknown) => void;
  inspectDrag: () => TabDragSnapshot | null;
  move: (tabId: string, index: number) => void;
  open: (options?: OpenTabOptions) => string;
  openContextMenu: (tabId: string, point: TabContextMenuPoint) => void;
  openGroupEditor: (memberId: string, host: unknown) => void;
  pin: (tabId: string) => void;
  select: (
    tabId: string,
    onContentFocus?: () => void,
  ) => undefined | (() => void);
  selectRange: (tabId: string) => void;
  toggleGroup: (tabId: string) => void;
  toggleMultiSelect: (tabId: string) => void;
  toggleMute: (tabId: string) => void;
  unpin: (tabId: string) => void;
  unsplit: (tabId: string) => void;
}>;

export type BrowserTabsBridge = TabActions &
  Readonly<{
    snapshot: () => readonly TabSnapshot[];
    subscribe: (listener: (event: TabStateEvent) => void) => () => boolean;
  }>;

export type BrowserTabsState = Readonly<{
  revision: number;
  tabs: readonly TabSnapshot[];
}>;

export type BrowserTabsStateAdapter = TabActions &
  Readonly<{
    dispose: () => boolean;
    snapshot: () => BrowserTabsState;
    status: () => Readonly<{
      disposed: boolean;
      revision: number;
      subscriberCount: number;
      tabCount: number;
    }>;
    subscribe: (listener: (state: BrowserTabsState) => void) => () => boolean;
    subscribeContextMenu: (listener: (open: boolean) => void) => () => boolean;
    subscribeDragEnd: (listener: (id: string) => void) => () => boolean;
  }>;

const createStateError = (code: string): Error => {
  const error = new Error(code);
  error.name = "FenneviaTabStateError";
  Object.defineProperties(error, {
    fenneviaCode: { enumerable: false, value: code },
    fenneviaPhase: { enumerable: false, value: "tab-state" },
  });
  return error;
};

export function isTabAudioState(value: unknown): value is TabAudioState {
  return typeof value === "string" && tabAudioStateSet.has(value);
}

export function isTabContainerColor(
  value: unknown,
): value is TabContainerColor {
  return typeof value === "string" && tabContainerColorSet.has(value);
}

export function isTabSharingState(value: unknown): value is TabSharingState {
  return typeof value === "string" && tabSharingStateSet.has(value);
}

export function isTabDragEndResult(value: unknown): value is TabDragEndResult {
  return typeof value === "string" && tabDragEndResultSet.has(value);
}

const isOpaqueId = (id: unknown): id is string =>
  typeof id === "string" && id.length > 0 && id.length <= 160;

const copyTabDragSnapshot = (candidate: unknown): TabDragSnapshot | null => {
  if (candidate === null) {
    return null;
  }
  if (
    !candidate ||
    typeof candidate !== "object" ||
    !("id" in candidate) ||
    !isOpaqueId(candidate.id) ||
    !("pinned" in candidate) ||
    typeof candidate.pinned !== "boolean" ||
    !("source" in candidate) ||
    (candidate.source !== "same-window" &&
      candidate.source !== "other-window") ||
    !("count" in candidate) ||
    !Number.isSafeInteger(candidate.count) ||
    (candidate.count as number) < 1 ||
    (candidate.count as number) > 1000
  ) {
    throw createStateError("FENNEVIA_TAB_STATE_DRAG_INVALID");
  }
  return Object.freeze({
    count: candidate.count as number,
    id: candidate.id,
    pinned: candidate.pinned,
    source: candidate.source,
  });
};

const copyTabDragDropResult = (candidate: unknown): TabDragDropResult => {
  if (
    !candidate ||
    typeof candidate !== "object" ||
    !("index" in candidate) ||
    !Number.isSafeInteger(candidate.index) ||
    (candidate.index as number) < 0 ||
    !("kind" in candidate) ||
    (candidate.kind !== "adopted" && candidate.kind !== "moved") ||
    !("tabId" in candidate) ||
    typeof candidate.tabId !== "string" ||
    candidate.tabId.length === 0 ||
    candidate.tabId.length > 160
  ) {
    throw createStateError("FENNEVIA_TAB_STATE_DRAG_DROP_INVALID");
  }
  return Object.freeze({
    index: candidate.index as number,
    kind: candidate.kind,
    tabId: candidate.tabId,
  });
};

const copyTabContainer = (
  candidate: TabContainerSnapshot | undefined,
): TabContainerSnapshot | undefined => {
  if (candidate === undefined) {
    return undefined;
  }
  if (
    !candidate ||
    typeof candidate !== "object" ||
    !isTabContainerColor(candidate.color) ||
    typeof candidate.label !== "string"
  ) {
    throw createStateError("FENNEVIA_TAB_STATE_SNAPSHOT_INVALID");
  }
  return Object.freeze({
    color: candidate.color,
    label: candidate.label.slice(0, maximumContainerLabelLength),
  });
};

const copyTabGroup = (group: TabGroupSnapshot): TabGroupSnapshot => {
  if (
    !group ||
    !isOpaqueId(group.id) ||
    !isTabGroupColor(group.color) ||
    typeof group.label !== "string" ||
    typeof group.collapsed !== "boolean" ||
    typeof group.visible !== "boolean" ||
    typeof group.canToggle !== "boolean" ||
    typeof group.canEdit !== "boolean" ||
    typeof group.canAdd !== "boolean" ||
    (group.canMove !== undefined && group.canMove !== true) ||
    (!group.visible && (!group.collapsed || !group.canToggle))
  ) {
    throw createStateError("FENNEVIA_TAB_STATE_SNAPSHOT_INVALID");
  }
  return Object.freeze({
    id: group.id,
    color: group.color,
    label: group.label.slice(0, maximumTabGroupLabelLength),
    collapsed: group.collapsed,
    visible: group.visible,
    canToggle: group.canToggle,
    canEdit: group.canEdit,
    canAdd: group.canAdd,
    ...(group.canMove ? { canMove: true as const } : {}),
  });
};

const copyTabSplit = (split: TabSplitSnapshot): TabSplitSnapshot => {
  if (
    !split ||
    !isOpaqueId(split.id) ||
    (split.side !== 0 && split.side !== 1) ||
    typeof split.active !== "boolean" ||
    typeof split.canUnsplit !== "boolean"
  ) {
    throw createStateError("FENNEVIA_TAB_STATE_SNAPSHOT_INVALID");
  }
  return Object.freeze({
    id: split.id,
    side: split.side,
    active: split.active,
    canUnsplit: split.canUnsplit,
  });
};

const copyTabSnapshot = (candidate: TabSnapshot): TabSnapshot => {
  if (
    !candidate ||
    typeof candidate !== "object" ||
    !isOpaqueId(candidate.id) ||
    typeof candidate.title !== "string" ||
    typeof candidate.loading !== "boolean" ||
    typeof candidate.pinned !== "boolean" ||
    typeof candidate.selected !== "boolean" ||
    (candidate.faviconUrl !== undefined &&
      typeof candidate.faviconUrl !== "string") ||
    (candidate.audio !== undefined && !isTabAudioState(candidate.audio)) ||
    (candidate.attention !== undefined &&
      typeof candidate.attention !== "boolean") ||
    (candidate.multiselected !== undefined &&
      typeof candidate.multiselected !== "boolean") ||
    (candidate.crashed !== undefined &&
      typeof candidate.crashed !== "boolean") ||
    (candidate.pictureInPicture !== undefined &&
      typeof candidate.pictureInPicture !== "boolean") ||
    (candidate.sharing !== undefined && !isTabSharingState(candidate.sharing))
  ) {
    throw createStateError("FENNEVIA_TAB_STATE_SNAPSHOT_INVALID");
  }

  const container = copyTabContainer(candidate.container);
  return Object.freeze({
    ...(candidate.attention === true ? { attention: true } : {}),
    ...(candidate.multiselected === true ? { multiselected: true } : {}),
    ...(candidate.audio === undefined ? {} : { audio: candidate.audio }),
    ...(container === undefined ? {} : { container }),
    ...(candidate.crashed === true ? { crashed: true } : {}),
    ...(candidate.faviconUrl === undefined
      ? {}
      : { faviconUrl: candidate.faviconUrl }),
    ...(candidate.group === undefined
      ? {}
      : { group: copyTabGroup(candidate.group) }),
    ...(candidate.pictureInPicture === true ? { pictureInPicture: true } : {}),
    id: candidate.id,
    loading: candidate.loading,
    pinned: candidate.pinned,
    selected: candidate.selected,
    ...(candidate.sharing === undefined ? {} : { sharing: candidate.sharing }),
    ...(candidate.split === undefined
      ? {}
      : { split: copyTabSplit(candidate.split) }),
    title: candidate.title.slice(0, maximumTabTitleLength),
  });
};

type TabCopies = WeakMap<TabSnapshot, TabSnapshot>;

const copyTabs = (
  tabs: readonly TabSnapshot[],
  copies?: TabCopies,
): readonly TabSnapshot[] => {
  if (!Array.isArray(tabs)) {
    throw createStateError("FENNEVIA_TAB_STATE_SNAPSHOT_INVALID");
  }
  const ids = new Set<string>();
  const copied: TabSnapshot[] = [];
  for (const tab of tabs) {
    const previous = copies?.get(tab);
    const copy = previous ?? copyTabSnapshot(tab);
    if (ids.has(copy.id))
      throw createStateError("FENNEVIA_TAB_STATE_ID_DUPLICATE");
    ids.add(copy.id);
    copied.push(copy);
    // Only reuse sanitized copies of immutable bridge rows. Mutable fixtures
    // and nested records must be validated again on every revision.
    if (
      !previous &&
      copies &&
      Object.isFrozen(tab) &&
      Object.isFrozen(tab.group) &&
      Object.isFrozen(tab.split) &&
      Object.isFrozen(tab.container)
    ) {
      copies.set(tab, copy);
    }
  }
  return Object.freeze(copied);
};

export function createBrowserTabsState(
  tabs: readonly TabSnapshot[],
  revision = 0,
): BrowserTabsState {
  return copyState(tabs, revision);
}

function copyState(
  tabs: readonly TabSnapshot[],
  revision: number,
  copies?: TabCopies,
): BrowserTabsState {
  if (!Number.isSafeInteger(revision) || revision < 0) {
    throw createStateError("FENNEVIA_TAB_STATE_REVISION_INVALID");
  }
  return Object.freeze({
    revision,
    tabs: copyTabs(tabs, copies),
  });
}

export function reduceBrowserTabsState(
  state: BrowserTabsState,
  event: TabStateEvent,
): BrowserTabsState {
  return reduceState(state, event);
}

function reduceState(
  state: BrowserTabsState,
  event: TabStateEvent,
  copies?: TabCopies,
): BrowserTabsState {
  if (event?.type === "context-menu" || event?.type === "drag-ended") {
    return state;
  }
  if (
    event?.type !== "snapshot" ||
    !Number.isSafeInteger(event.revision) ||
    event.revision < 1
  ) {
    throw createStateError("FENNEVIA_TAB_STATE_EVENT_INVALID");
  }
  if (event.revision <= state.revision) {
    return state;
  }
  return copyState(event.tabs, event.revision, copies);
}

export function createBrowserTabsStateAdapter(
  bridge: BrowserTabsBridge,
): BrowserTabsStateAdapter {
  if (
    !bridge ||
    typeof bridge !== "object" ||
    typeof bridge.activateKeepingMultiSelect !== "function" ||
    typeof bridge.beginDrag !== "function" ||
    typeof bridge.clearMultiSelect !== "function" ||
    typeof bridge.close !== "function" ||
    typeof bridge.dropDrag !== "function" ||
    typeof bridge.dropInGroup !== "function" ||
    typeof bridge.groupCreationDelay !== "function" ||
    typeof bridge.previewTab !== "function" ||
    typeof bridge.stopPreview !== "function" ||
    typeof bridge.endDrag !== "function" ||
    typeof bridge.inspectDrag !== "function" ||
    typeof bridge.move !== "function" ||
    typeof bridge.open !== "function" ||
    typeof bridge.openContextMenu !== "function" ||
    typeof bridge.openGroupEditor !== "function" ||
    typeof bridge.pin !== "function" ||
    typeof bridge.select !== "function" ||
    typeof bridge.selectRange !== "function" ||
    typeof bridge.snapshot !== "function" ||
    typeof bridge.subscribe !== "function" ||
    typeof bridge.toggleGroup !== "function" ||
    typeof bridge.toggleMultiSelect !== "function" ||
    typeof bridge.toggleMute !== "function" ||
    typeof bridge.unpin !== "function" ||
    typeof bridge.unsplit !== "function"
  ) {
    throw createStateError("FENNEVIA_TAB_STATE_BRIDGE_INVALID");
  }

  let activeBridge: BrowserTabsBridge | null = bridge;
  let disposed = false;
  const copies: TabCopies = new WeakMap();
  let state = copyState(bridge.snapshot(), 0, copies);
  const listeners = new Set<(state: BrowserTabsState) => void>();
  const contextMenuListeners = new Set<(open: boolean) => void>();
  const dragEndListeners = new Set<(id: string) => void>();
  const unsubscribeBridge = bridge.subscribe((event) => {
    if (disposed) {
      return;
    }
    if (event?.type === "drag-ended") {
      if (!isOpaqueId(event.id)) {
        throw createStateError("FENNEVIA_TAB_STATE_EVENT_INVALID");
      }
      for (const listener of Array.from(dragEndListeners)) listener(event.id);
      return;
    }
    if (event?.type === "context-menu") {
      if (typeof event.open !== "boolean") {
        throw createStateError("FENNEVIA_TAB_STATE_EVENT_INVALID");
      }
      for (const listener of Array.from(contextMenuListeners)) {
        listener(event.open);
      }
      return;
    }
    const nextState = reduceState(state, event, copies);
    if (nextState === state) {
      return;
    }
    state = nextState;
    for (const listener of Array.from(listeners)) {
      listener(state);
    }
  });

  if (typeof unsubscribeBridge !== "function") {
    throw createStateError("FENNEVIA_TAB_STATE_SUBSCRIPTION_INVALID");
  }

  const requireBridge = (): BrowserTabsBridge => {
    if (disposed || !activeBridge) {
      throw createStateError("FENNEVIA_TAB_STATE_DISPOSED");
    }
    return activeBridge;
  };

  function subscribe<T>(
    set: Set<(value: T) => void>,
    listener: (value: T) => void,
  ) {
    requireBridge();
    if (typeof listener !== "function") {
      throw createStateError("FENNEVIA_TAB_STATE_LISTENER_INVALID");
    }
    set.add(listener);
    let subscribed = true;
    return Object.freeze(() => {
      if (!subscribed) return false;
      subscribed = false;
      set.delete(listener);
      return true;
    });
  }

  return Object.freeze({
    activateKeepingMultiSelect(tabId: string): void {
      requireBridge().activateKeepingMultiSelect(tabId);
    },

    beginDrag(tabId: string, wholeGroup = false): string {
      const dragId = requireBridge().beginDrag(tabId, wholeGroup);
      if (!isOpaqueId(dragId)) {
        throw createStateError("FENNEVIA_TAB_STATE_DRAG_INVALID");
      }
      return dragId;
    },

    clearMultiSelect(): void {
      requireBridge().clearMultiSelect();
    },

    close(tabId: string): void {
      requireBridge().close(tabId);
    },

    dispose(): boolean {
      if (disposed) {
        return false;
      }
      disposed = true;
      activeBridge = null;
      state = createBrowserTabsState([], state.revision);
      listeners.clear();
      contextMenuListeners.clear();
      dragEndListeners.clear();
      unsubscribeBridge();
      return true;
    },

    dropDrag(index: number): TabDragDropResult {
      return copyTabDragDropResult(requireBridge().dropDrag(index));
    },

    dropInGroup(
      memberId: string,
      mode: "join" | "create" = "join",
    ): TabDragDropResult {
      return copyTabDragDropResult(requireBridge().dropInGroup(memberId, mode));
    },

    groupCreationDelay(): number | null {
      const delay = requireBridge().groupCreationDelay();
      return delay !== null &&
        Number.isSafeInteger(delay) &&
        delay >= 0 &&
        delay <= 2147483647
        ? delay
        : null;
    },

    previewTab(tabId: string, host: unknown): boolean {
      return requireBridge().previewTab(tabId, host) === true;
    },

    stopPreview(host?: unknown): void {
      activeBridge?.stopPreview(host);
    },

    endDrag(dragId: string, options: TabDragEndOptions): TabDragEndResult {
      const result = requireBridge().endDrag(dragId, options);
      if (!isTabDragEndResult(result)) {
        throw createStateError("FENNEVIA_TAB_STATE_DRAG_END_INVALID");
      }
      return result;
    },

    inspectDrag(): TabDragSnapshot | null {
      return copyTabDragSnapshot(requireBridge().inspectDrag());
    },

    move(tabId: string, index: number): void {
      requireBridge().move(tabId, index);
    },

    open(options?: OpenTabOptions): string {
      return requireBridge().open(options);
    },

    openContextMenu(tabId: string, point: TabContextMenuPoint): void {
      requireBridge().openContextMenu(tabId, point);
    },

    openGroupEditor(memberId: string, host: unknown): void {
      requireBridge().openGroupEditor(memberId, host);
    },

    pin(tabId: string): void {
      requireBridge().pin(tabId);
    },

    select(tabId: string, onContentFocus?: () => void) {
      return requireBridge().select(tabId, onContentFocus);
    },

    selectRange(tabId: string): void {
      requireBridge().selectRange(tabId);
    },

    snapshot(): BrowserTabsState {
      return state;
    },

    status() {
      return Object.freeze({
        disposed,
        revision: state.revision,
        subscriberCount: listeners.size,
        tabCount: state.tabs.length,
      });
    },

    subscribe(listener: (state: BrowserTabsState) => void): () => boolean {
      return subscribe(listeners, listener);
    },

    subscribeContextMenu(listener: (open: boolean) => void): () => boolean {
      return subscribe(contextMenuListeners, listener);
    },

    subscribeDragEnd(listener: (id: string) => void): () => boolean {
      return subscribe(dragEndListeners, listener);
    },

    toggleGroup(tabId: string): void {
      requireBridge().toggleGroup(tabId);
    },

    toggleMultiSelect(tabId: string): void {
      requireBridge().toggleMultiSelect(tabId);
    },

    toggleMute(tabId: string): void {
      requireBridge().toggleMute(tabId);
    },

    unpin(tabId: string): void {
      requireBridge().unpin(tabId);
    },

    unsplit(tabId: string): void {
      requireBridge().unsplit(tabId);
    },
  });
}
