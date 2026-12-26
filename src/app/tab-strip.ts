import type { TabSnapshot } from "./tab-state";
import { interpolate } from "./i18n.ts";

export const untitledTabLabel = "Untitled tab";
export const newTabHighlightDurationMs = 500;
export const tabDropEdgeTargetSizePx = 32;
export const tabDetachIntentDistancePx = 16;

export type TabDragScreenPoint = Readonly<{
  screenX: number;
  screenY: number;
}>;

export type TabStripLabels = Readonly<{
  allowMedia: string;
  attention: string;
  cameraInUse: string;
  close: string;
  closeCount: string;
  crashed: string;
  indexOf: string;
  loading: string;
  mediaBlocked: string;
  microphoneInUse: string;
  mute: string;
  muted: string;
  pin: string;
  pinned: string;
  pip: string;
  playing: string;
  screenSharing: string;
  unmute: string;
  unpin: string;
  untitled: string;
}>;

export const defaultTabStripLabels: TabStripLabels = Object.freeze({
  allowMedia: "Allow media for",
  attention: "Attention",
  cameraInUse: "Using camera",
  close: "Close",
  closeCount: "Close {count} tabs",
  crashed: "Crashed",
  indexOf: "{index} of {total}",
  loading: "Loading",
  mediaBlocked: "Media blocked",
  microphoneInUse: "Using microphone",
  mute: "Mute",
  muted: "Muted",
  pin: "Pin",
  pinned: "Pinned",
  pip: "Picture in picture",
  playing: "Playing",
  screenSharing: "Sharing screen",
  unmute: "Unmute",
  unpin: "Unpin",
  untitled: untitledTabLabel,
});

export type TabStripKeyAction =
  | Readonly<{ tabId: string; type: "close" }>
  | Readonly<{ tabId: string; type: "select" | "range" | "toggle-multi" }>
  | Readonly<{ tabId: string; type: "move"; targetIndex: number }>;

export type TabDropPreview = Readonly<{
  index: number;
  position: "after" | "before";
}> | null;

export type TabDragShift = "down" | "up" | null;

export function hasTabDetachIntent(
  origin: TabDragScreenPoint | null,
  current: TabDragScreenPoint | null,
): boolean {
  if (
    !origin ||
    !current ||
    !Number.isFinite(origin.screenX) ||
    !Number.isFinite(origin.screenY) ||
    !Number.isFinite(current.screenX) ||
    !Number.isFinite(current.screenY)
  ) {
    return false;
  }
  const deltaX = current.screenX - origin.screenX;
  const deltaY = current.screenY - origin.screenY;
  return (
    deltaX * deltaX + deltaY * deltaY >=
    tabDetachIntentDistancePx * tabDetachIntentDistancePx
  );
}

export function normalizeTabDropPointerY(
  pointerY: number,
  listTop: number,
  listBottom: number,
): number | null {
  if (
    !Number.isFinite(pointerY) ||
    !Number.isFinite(listTop) ||
    !Number.isFinite(listBottom) ||
    listBottom <= listTop
  ) {
    return null;
  }

  const edgeTargetSize = Math.min(
    tabDropEdgeTargetSizePx,
    (listBottom - listTop) / 2,
  );
  if (pointerY <= listTop + edgeTargetSize) {
    return listTop;
  }
  if (pointerY >= listBottom - edgeTargetSize) {
    return listBottom;
  }
  return pointerY;
}

export function getDisplayTabTitle(
  tab: TabSnapshot,
  labels: TabStripLabels = defaultTabStripLabels,
): string {
  return tab.title.trim().length === 0 ? labels.untitled : tab.title;
}

export function getTabAccessibleName(
  tab: TabSnapshot,
  index: number,
  tabCount: number,
  labels: TabStripLabels = defaultTabStripLabels,
): string {
  const audioLabel =
    tab.audio === "playing"
      ? labels.playing
      : tab.audio === "muted"
        ? labels.muted
        : tab.audio === "blocked"
          ? labels.mediaBlocked
          : undefined;
  const sharingLabel =
    tab.sharing === "camera"
      ? labels.cameraInUse
      : tab.sharing === "microphone"
        ? labels.microphoneInUse
        : tab.sharing === "screen"
          ? labels.screenSharing
          : undefined;
  const states = [
    interpolate(labels.indexOf, { index: index + 1, total: tabCount }),
    tab.pinned ? labels.pinned : undefined,
    tab.crashed ? labels.crashed : undefined,
    tab.loading ? labels.loading : undefined,
    audioLabel,
    sharingLabel,
    tab.attention ? labels.attention : undefined,
    tab.pictureInPicture ? labels.pip : undefined,
    tab.container?.label,
  ].filter((state): state is string => state !== undefined);
  return `${getDisplayTabTitle(tab, labels)}, ${states.join(", ")}`;
}

export function getTabActionAccessibleName(
  action: "close" | "mute" | "pin" | "resume-media" | "unmute" | "unpin",
  tab: TabSnapshot,
  labels: TabStripLabels = defaultTabStripLabels,
  count = 1,
): string {
  if (action === "close" && count > 1) {
    return interpolate(labels.closeCount, { count });
  }
  const verb =
    action === "close"
      ? labels.close
      : action === "pin"
        ? labels.pin
        : action === "unpin"
          ? labels.unpin
          : action === "mute"
            ? labels.mute
            : action === "unmute"
              ? labels.unmute
              : labels.allowMedia;
  return `${verb} ${getDisplayTabTitle(tab, labels)}`;
}

export function getTabAudioAction(
  tab: TabSnapshot,
): "mute" | "resume-media" | "unmute" | null {
  if (tab.audio === "blocked") {
    return "resume-media";
  }
  if (tab.audio === "muted") {
    return "unmute";
  }
  if (tab.audio === "playing") {
    return "mute";
  }
  return null;
}

export function isTabVisible(tab: TabSnapshot): boolean {
  return (
    !tab.group?.collapsed ||
    tab.group.visible ||
    tab.selected ||
    tab.multiselected === true ||
    tab.split?.active === true
  );
}

// A native group occupies one contiguous run. Keep its header even when
// every member is folded, and keep native indices for drag and move actions.
export function tabGroupSizeAtStart(
  tabs: readonly TabSnapshot[],
  index: number,
): number {
  const group = tabs[index]?.group;
  if (!group || tabs[index - 1]?.group?.id === group.id) return 0;
  let end = index + 1;
  while (tabs[end]?.group?.id === group.id) end++;
  return end - index;
}

export function resolveRovingTabId(
  tabs: readonly TabSnapshot[],
  preferredTabId?: string | null,
): string | null {
  if (
    preferredTabId &&
    tabs.some((tab) => tab.id === preferredTabId && isTabVisible(tab))
  ) {
    return preferredTabId;
  }
  return (
    tabs.find((tab) => tab.selected)?.id ?? tabs.find(isTabVisible)?.id ?? null
  );
}

// A batch needs one scroll destination and one opening animation.
export function findOpenedTabToReveal(
  previousTabs: readonly TabSnapshot[],
  nextTabs: readonly TabSnapshot[],
): string | undefined {
  // Selection changes and closes keep the surviving IDs in order.
  if (nextTabs.length <= previousTabs.length) {
    let matched = 0;
    for (const tab of previousTabs) {
      if (tab.id === nextTabs[matched]?.id) matched++;
    }
    if (matched === nextTabs.length) return;
  }
  const previousIds = new Set(previousTabs.map((tab) => tab.id));
  let lastOpened: string | undefined;
  for (const tab of nextTabs) {
    if (previousIds.has(tab.id) || !isTabVisible(tab)) continue;
    if (tab.selected) return tab.id;
    lastOpened = tab.id;
  }
  return lastOpened;
}

export function isDraggedTabMissing(
  tabs: readonly TabSnapshot[],
  draggingTabId: string | null,
): boolean {
  return (
    draggingTabId !== null &&
    !tabs.some((candidate) => candidate.id === draggingTabId)
  );
}

export function findCloseFocusTarget(
  tabs: readonly TabSnapshot[],
  tabId: string,
): string | null {
  const visible = tabs.filter(isTabVisible);
  const index = visible.findIndex((tab) => tab.id === tabId);
  if (index < 0) {
    return resolveRovingTabId(visible);
  }
  return visible[index + 1]?.id ?? visible[index - 1]?.id ?? null;
}

export function findTabMoveIndex(
  tabs: readonly TabSnapshot[],
  tabId: string,
  delta: -1 | 1,
): number | null {
  return findTabGroupMoveIndex(tabs, [tabId], delta);
}

function sameSplit(left?: TabSnapshot, right?: TabSnapshot): boolean {
  return (
    !!left?.split &&
    left.split.id === right?.split?.id &&
    left.pinned === right.pinned
  );
}

function selectedForMove(tabs: readonly TabSnapshot[], handle: TabSnapshot) {
  return handle.multiselected
    ? tabs.filter((tab) => tab.multiselected && tab.pinned === handle.pinned)
    : [handle];
}

// Firefox moves an entire split, even when only one side is selected.
function includeSplitPartners(
  tabs: readonly TabSnapshot[],
  selected: readonly TabSnapshot[],
) {
  const moving = new Set(selected);
  for (let i = 1; i < tabs.length; i++) {
    const left = tabs[i - 1];
    const right = tabs[i];
    if (sameSplit(left, right) && (moving.has(left) || moving.has(right))) {
      moving.add(left);
      moving.add(right);
    }
  }
  return tabs.filter((tab) => moving.has(tab));
}

export type TabPointerAction =
  "activate" | "activate-keep-multi" | "range" | "toggle-multi";

export function hasAccelModifier(
  event: Readonly<{
    ctrlKey: boolean;
    getModifierState?: (key: string) => boolean;
    metaKey: boolean;
  }>,
): boolean {
  if (typeof event.getModifierState === "function") {
    try {
      if (event.getModifierState("Accel")) {
        return true;
      }
    } catch {
      // Fall through to ctrl/meta when Accel is unavailable.
    }
  }
  return event.ctrlKey === true || event.metaKey === true;
}

export function resolveTabPointerAction(
  event: Readonly<{
    altKey: boolean;
    button?: number;
    ctrlKey: boolean;
    getModifierState?: (key: string) => boolean;
    metaKey: boolean;
    shiftKey: boolean;
  }>,
  tab: Pick<TabSnapshot, "multiselected" | "selected">,
): TabPointerAction {
  if (event.button !== undefined && event.button !== 0) {
    return "activate";
  }
  if (event.altKey) {
    return "activate";
  }
  if (event.shiftKey) {
    return "range";
  }
  if (hasAccelModifier(event)) {
    return "toggle-multi";
  }
  if (!tab.selected && tab.multiselected) {
    return "activate-keep-multi";
  }
  return "activate";
}

export function countMultiSelectedTabs(tabs: readonly TabSnapshot[]): number {
  return tabs.reduce(
    (total, tab) => total + (tab.multiselected === true ? 1 : 0),
    0,
  );
}

// Reuse this set across rows. Firefox also moves the other side of every
// selected split, including pairs that do not contain the drag handle.
export function getTabDragIds(
  tabs: readonly TabSnapshot[],
  draggingTabId: string | null,
): ReadonlySet<string> {
  const handle = draggingTabId && tabs.find((tab) => tab.id === draggingTabId);
  if (!handle) return new Set();
  if (!handle.multiselected && !handle.split) return new Set([handle.id]);
  const moving = includeSplitPartners(tabs, selectedForMove(tabs, handle));
  return new Set(moving.map((tab) => tab.id));
}

export function isTabInDragGroup(
  tabs: readonly TabSnapshot[],
  draggingTabId: string | null,
  tabId: string,
): boolean {
  return getTabDragIds(tabs, draggingTabId).has(tabId);
}

export function isCollapsedDragMember(
  tabs: readonly TabSnapshot[],
  draggingTabId: string | null,
  tabId: string,
  movingIds?: ReadonlySet<string>,
): boolean {
  return (
    draggingTabId !== null &&
    tabId !== draggingTabId &&
    (movingIds?.has(tabId) ?? isTabInDragGroup(tabs, draggingTabId, tabId))
  );
}

export function findTabGroupMoveIndex(
  tabs: readonly TabSnapshot[],
  movingIds: readonly string[],
  delta: -1 | 1,
): number | null {
  if (movingIds.length === 0) {
    return null;
  }
  const idSet = new Set(movingIds);
  const moving = tabs.filter((tab) => idSet.has(tab.id));
  if (moving.length !== movingIds.length || moving.length === 0) {
    return null;
  }
  return stepMoveIndex(tabs, includeSplitPartners(tabs, moving), delta);
}

function stepMoveIndex(
  tabs: readonly TabSnapshot[],
  moving: readonly TabSnapshot[],
  delta: -1 | 1,
): number | null {
  const pinned = moving[0]?.pinned;
  if (moving.some((tab) => tab.pinned !== pinned)) {
    return null;
  }
  const firstIndex = tabs.indexOf(moving[0]);
  const lastIndex = tabs.indexOf(moving[moving.length - 1]);
  if (lastIndex - firstIndex + 1 !== moving.length) {
    return null;
  }
  const edge = delta === 1 ? lastIndex + 1 : firstIndex - 1;
  const neighbor = tabs[edge];
  if (!neighbor || neighbor.pinned !== pinned) {
    return null;
  }
  return firstIndex + delta * (sameSplit(neighbor, tabs[edge + delta]) ? 2 : 1);
}

export function resolveTabDropIndex(
  tabs: readonly TabSnapshot[],
  draggingTabId: string,
  itemMids: readonly number[],
  pointerY: number,
  movingIds = getTabDragIds(tabs, draggingTabId),
  draggingIndex = tabs.findIndex((tab) => tab.id === draggingTabId),
  pinnedCount = tabs.filter((tab) => tab.pinned).length,
): number | null {
  if (
    draggingIndex < 0 ||
    itemMids.length !== tabs.length ||
    !Number.isFinite(pointerY)
  ) {
    return null;
  }
  const dragging = tabs[draggingIndex];
  if (!dragging || dragging.id !== draggingTabId) {
    return null;
  }

  // The pinned and regular lists scroll independently. Offscreen pinned
  // rows can overlap the regular viewport in measured coordinates.
  const start = dragging.pinned ? 0 : pinnedCount;
  const end = dragging.pinned ? pinnedCount : tabs.length;
  let insertBefore = end;
  for (let index = 0; index < itemMids.length; index++) {
    const midpoint = itemMids[index];
    if (!Number.isFinite(midpoint)) return null;
    if (
      index >= start &&
      index < end &&
      insertBefore === end &&
      pointerY < midpoint &&
      (index === draggingIndex || !movingIds.has(tabs[index].id))
    ) {
      insertBefore = index;
    }
  }

  if (sameSplit(tabs[insertBefore - 1], tabs[insertBefore])) {
    insertBefore += insertBefore > draggingIndex ? 1 : -1;
  }
  const slot = insertBefore > draggingIndex ? insertBefore - 1 : insertBefore;
  const targetIndex = Math.min(Math.max(slot, start), end - 1);
  return targetIndex === draggingIndex || sameSplit(dragging, tabs[targetIndex])
    ? null
    : targetIndex;
}

export function resolveTabDropPreview(
  tabs: readonly TabSnapshot[],
  draggingTabId: string,
  targetIndex: number | null,
  movingIds = getTabDragIds(tabs, draggingTabId),
  draggingIndex = tabs.findIndex((tab) => tab.id === draggingTabId),
): TabDropPreview {
  if (
    draggingIndex < 0 ||
    targetIndex === null ||
    !Number.isSafeInteger(targetIndex) ||
    targetIndex < 0 ||
    targetIndex >= tabs.length ||
    targetIndex === draggingIndex
  ) {
    return null;
  }
  const marker = tabs[targetIndex];
  if (!marker || marker.pinned !== tabs[draggingIndex]?.pinned) return null;
  if (!movingIds.has(marker.id)) {
    return Object.freeze({
      index: targetIndex,
      position: targetIndex < draggingIndex ? "before" : "after",
    });
  }
  // Collapsed drag members have no row. Anchor the marker to a stationary
  // neighbour in the same independently scrolling partition.
  const neighbor = (step: 1 | -1): TabDropPreview => {
    for (let i = targetIndex + step; i >= 0 && i < tabs.length; i += step) {
      const tab = tabs[i];
      if (tab.pinned !== marker.pinned) break;
      if (!movingIds.has(tab.id))
        return Object.freeze({
          index: i,
          position: step === 1 ? "before" : "after",
        });
    }
    return null;
  };
  return neighbor(1) ?? neighbor(-1);
}

export function resolveTabDragShift(
  tabs: readonly TabSnapshot[],
  draggingTabId: string,
  targetIndex: number | null,
  itemIndex: number,
  movingIds = getTabDragIds(tabs, draggingTabId),
  draggingIndex = tabs.findIndex((tab) => tab.id === draggingTabId),
): TabDragShift {
  const item = tabs[itemIndex];
  if (
    draggingIndex < 0 ||
    targetIndex === null ||
    !Number.isSafeInteger(targetIndex) ||
    targetIndex < 0 ||
    targetIndex >= tabs.length ||
    targetIndex === draggingIndex ||
    !Number.isSafeInteger(itemIndex) ||
    itemIndex < 0 ||
    itemIndex >= tabs.length ||
    !item
  ) {
    return null;
  }
  if (
    targetIndex < draggingIndex &&
    itemIndex >= targetIndex &&
    itemIndex < draggingIndex
  ) {
    return movingIds.has(item.id) ? null : "down";
  }
  if (
    targetIndex > draggingIndex &&
    itemIndex > draggingIndex &&
    itemIndex <= targetIndex
  ) {
    return movingIds.has(item.id) ? null : "up";
  }
  return null;
}

export function resolveExternalTabDropIndex(
  tabs: readonly TabSnapshot[],
  itemMids: readonly number[],
  pointerY: number,
  pinned: boolean,
  pinnedCount = tabs.filter((tab) => tab.pinned).length,
): number | null {
  if (itemMids.length !== tabs.length || !Number.isFinite(pointerY)) {
    return null;
  }

  const end = pinned ? pinnedCount : tabs.length;
  let insertBefore = end;
  for (let index = pinned ? 0 : pinnedCount; index < end; index++) {
    const midpoint = itemMids[index];
    if (!Number.isFinite(midpoint)) {
      return null;
    }
    if (pointerY < midpoint) {
      insertBefore = index;
      break;
    }
  }

  if (sameSplit(tabs[insertBefore - 1], tabs[insertBefore])) {
    const center = (itemMids[insertBefore - 1] + itemMids[insertBefore]) / 2;
    insertBefore += pointerY < center ? -1 : 1;
  }
  return insertBefore;
}

export function resolveExternalTabDragShift(
  tabs: readonly TabSnapshot[],
  targetIndex: number | null,
  itemIndex: number,
): TabDragShift {
  if (
    targetIndex === null ||
    !Number.isSafeInteger(targetIndex) ||
    targetIndex < 0 ||
    targetIndex > tabs.length ||
    !Number.isSafeInteger(itemIndex) ||
    itemIndex < 0 ||
    itemIndex >= tabs.length
  ) {
    return null;
  }
  return itemIndex >= targetIndex ? "down" : null;
}

export function resolveDraggedTabTranslateY(
  originalTop: number,
  pointerY: number,
  pointerOffsetY: number,
  minimumTop: number,
  maximumTop: number,
): number | null {
  if (
    !Number.isFinite(originalTop) ||
    !Number.isFinite(pointerY) ||
    !Number.isFinite(pointerOffsetY) ||
    pointerOffsetY < 0 ||
    !Number.isFinite(minimumTop) ||
    !Number.isFinite(maximumTop) ||
    minimumTop > maximumTop
  ) {
    return null;
  }
  const desiredTop = Math.min(
    Math.max(pointerY - pointerOffsetY, minimumTop),
    maximumTop,
  );
  return desiredTop - originalTop;
}

export function getTabStripKeyAction(
  tabs: readonly TabSnapshot[],
  currentTabId: string,
  key: string,
  direction: "ltr" | "rtl" = "ltr",
  orientation: "horizontal" | "vertical" = "horizontal",
  modifiers?: Readonly<{
    altKey: boolean;
    ctrlKey: boolean;
    metaKey: boolean;
    shiftKey: boolean;
    getModifierState?: (key: string) => boolean;
  }>,
): TabStripKeyAction | null {
  if (modifiers?.altKey) return null;
  const visible = tabs.filter(isTabVisible);
  const currentIndex = visible.findIndex((tab) => tab.id === currentTabId);
  if (currentIndex < 0) return null;
  const accelerator = modifiers && hasAccelModifier(modifiers);
  const previous = orientation === "vertical" ? "ArrowUp" : "ArrowLeft";
  const next = orientation === "vertical" ? "ArrowDown" : "ArrowRight";
  const step = key === next ? 1 : key === previous ? -1 : 0;
  const delta =
    orientation === "horizontal" && direction === "rtl" ? -step : step;
  if (modifiers?.shiftKey) {
    const boundary = key === "Home" || key === "End";
    if (!delta && !(accelerator && boundary)) return null;
    if (!accelerator) {
      const target = visible[currentIndex + delta];
      return target ? Object.freeze({ tabId: target.id, type: "range" }) : null;
    }
    const current = visible[currentIndex];
    const selected = selectedForMove(tabs, current);
    const moving = includeSplitPartners(tabs, selected);
    const tabId = current.multiselected ? selected[0].id : moving[0].id;
    if (boundary) {
      const pinned = tabs.filter((tab) => tab.pinned).length;
      const start = current.pinned ? 0 : pinned;
      const end = current.pinned ? pinned : tabs.length;
      const targetIndex = key === "Home" ? start : end - moving.length;
      // A non-contiguous selection may already touch the boundary without
      // occupying the requested block. Only a complete match is a no-op.
      if (moving.every((tab, offset) => tabs[targetIndex + offset] === tab)) {
        return null;
      }
      return Object.freeze({ type: "move", tabId, targetIndex });
    }
    const targetIndex = stepMoveIndex(tabs, moving, delta > 0 ? 1 : -1);
    return targetIndex === null
      ? null
      : Object.freeze({ type: "move", tabId, targetIndex });
  }
  if (accelerator) {
    return key === " "
      ? Object.freeze({ tabId: currentTabId, type: "toggle-multi" })
      : null;
  }
  if (key === "Delete") {
    return Object.freeze({ tabId: currentTabId, type: "close" });
  }
  if (key === "Enter" || key === " ") {
    return Object.freeze({ tabId: currentTabId, type: "select" });
  }

  let targetIndex: number | undefined;
  if (key === "Home") {
    targetIndex = 0;
  } else if (key === "End") {
    targetIndex = visible.length - 1;
  } else if (delta) {
    targetIndex = (currentIndex + delta + visible.length) % visible.length;
  }

  const target = targetIndex === undefined ? undefined : visible[targetIndex];
  return target ? Object.freeze({ tabId: target.id, type: "select" }) : null;
}
