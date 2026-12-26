// SPDX-License-Identifier: MPL-2.0

import type { TabDragSnapshot, TabSnapshot } from "../../../app/tab-state.ts";
import {
  getTabDragIds,
  isTabVisible,
  normalizeTabDropPointerY,
  resolveDraggedTabTranslateY,
  resolveExternalTabDropIndex,
  resolveTabDropIndex,
  resolveTabDropPreview,
} from "../../../app/tab-strip.ts";

type Strip = Readonly<{
  horizontal: boolean;
  tabs: readonly TabSnapshot[];
  draggingGroup?: boolean;
  pinned?: HTMLElement;
  regular?: HTMLElement;
}>;

type MeasuredRow = Readonly<{
  id: string;
  pinned: boolean;
  groupId?: string;
  headerStart?: number;
  headerSize?: number;
  visible: boolean;
  start: number;
  size: number;
}>;

type Measurements = Readonly<{
  dragId: string;
  draggingGroup: boolean;
  horizontal: boolean;
  snapshot: readonly TabSnapshot[] | null;
  sourceIndex: number;
  movingIds: ReadonlySet<string>;
  split: number;
  headers: readonly number[];
  mids: readonly number[];
  rows: readonly MeasuredRow[];
  pinnedItemSize: number;
  regularItemSize: number;
  pinnedScroll: number;
  regularScroll: number;
  pointerOffset: number | null;
}>;

export type DropGeometry = Readonly<{
  targetIndex: number | null;
  groupTargetId?: string;
  createTargetId?: string;
  translation: number | null;
  position: "before" | "after" | null;
  marker: number | null;
}>;

const start = (rect: DOMRect, horizontal: boolean) =>
  horizontal ? rect.left : rect.top;
const size = (rect: DOMRect, horizontal: boolean) =>
  horizontal ? rect.width : rect.height;
const scroll = (element: HTMLElement | undefined, horizontal: boolean) =>
  horizontal ? element?.scrollLeft : element?.scrollTop;

function startsGroup(tabs: readonly TabSnapshot[], index: number) {
  const group = tabs[index]?.group;
  return group !== undefined && group.id !== tabs[index - 1]?.group?.id;
}

// A partition may consist entirely of folded groups. Prefer a visible tab
// when possible and measure the fallback once per capture, not per dragover.
function partitionItemSize(
  rows: readonly MeasuredRow[],
  first: number,
  end: number,
) {
  let heading = 0;
  for (let i = first; i < end; i++) {
    const row = rows[i];
    if (row.visible && row.size > 0) return row.size;
    if (row.headerSize && !heading) heading = row.headerSize;
  }
  return heading;
}

// Single ordinary tabs and whole groups keep all their measured rows. Only
// those drags have ordered midpoints, including duplicates in folded groups.
function slotAt(mids: readonly number[], first: number, point: number) {
  let end = mids.length;
  while (first < end) {
    const middle = Math.floor((first + end) / 2);
    if (point < mids[middle]) end = middle;
    else first = middle + 1;
  }
  return first;
}

function groupSlot(
  tabs: readonly TabSnapshot[],
  { mids, split, sourceIndex }: Measurements,
  point: number,
): number | null {
  const source = tabs[sourceIndex].group;
  if (!source) return null;
  let slot = slotAt(mids, split, point);
  if (
    tabs[slot]?.group?.id === source.id ||
    tabs[slot - 1]?.group?.id === source.id
  ) {
    return null;
  }
  const direction = slot > sourceIndex ? 1 : -1;
  // Keep neighbouring groups and splits intact. Firefox adjusts the original
  // slot for the number of tabs in the moving group.
  while (slot > split && slot < tabs.length) {
    const left = tabs[slot - 1];
    const right = tabs[slot];
    const sameGroup = left.group && left.group.id === right.group?.id;
    const samePair = left.split && left.split.id === right.split?.id;
    if (!sameGroup && !samePair) break;
    slot += direction;
  }
  return slot;
}

function creationTarget(
  tabs: readonly TabSnapshot[],
  { rows, mids, split, sourceIndex }: Measurements,
  point: number,
): string | undefined {
  // Use the raw pointer against the original row centres. Edge snapping and
  // the animation that makes room for a drop must not start a hover timer.
  const slot = slotAt(mids, split, point);
  for (let i = Math.max(slot - 1, split); i <= slot && i < rows.length; i++) {
    if (
      i !== sourceIndex &&
      !tabs[i].multiselected &&
      !tabs[i].group &&
      !tabs[i].split &&
      Math.abs(point - mids[i]) < rows[i].size * 0.2
    )
      return rows[i].id;
  }
  return undefined;
}

// Keep row positions relative to the list and independent of animated transforms.
// During a drag only the list's origin and the two scroll offsets need updating.
export function createTabDragGeometry(read: () => Strip) {
  let measured: Measurements | null = null;

  function capture(
    list: HTMLElement,
    dragId: string,
    local?: Readonly<{
      pointer: number;
      tabId: string;
      preservePointerOffset?: boolean;
    }>,
  ): boolean {
    const { tabs, horizontal, pinned, regular, draggingGroup = false } = read();
    const items = list.querySelectorAll<HTMLElement>(
      "[data-fennevia-tab-item], [data-fennevia-tab-group]",
    );
    const source = local ? tabs.findIndex((tab) => tab.id === local.tabId) : -1;
    if (
      local &&
      (source < 0 ||
        (draggingGroup
          ? tabs[source].pinned || !startsGroup(tabs, source)
          : !isTabVisible(tabs[source])) ||
        !Number.isFinite(local.pointer))
    ) {
      measured = null;
      return false;
    }
    const origin = start(list.getBoundingClientRect(), horizontal);
    // Folded members share the header's hit area or that of the last
    // visible member. Their slots still count in Firefox's native order.
    const rows: MeasuredRow[] = [];
    const headers: number[] = [];
    const mids: number[] = [];
    let split = 0;
    let cursor = 0;
    let bounds: DOMRect | undefined;
    for (let index = 0; index < tabs.length; index++) {
      const tab = tabs[index];
      // The DOM renders every pinned row before the regular rows.
      if (tab.pinned) {
        if (index !== split) break;
        split++;
      }
      let headerStart: number | undefined;
      let headerSize: number | undefined;
      if (startsGroup(tabs, index)) {
        headers.push(index);
        bounds = items[cursor++]?.getBoundingClientRect();
        if (!bounds) break;
        headerStart = start(bounds, horizontal) - origin;
        headerSize = size(bounds, horizontal);
      }
      const visible = isTabVisible(tab);
      if (visible) bounds = items[cursor++]?.getBoundingClientRect();
      if (!bounds) break;
      const rowStart = start(bounds, horizontal) - origin;
      const rowSize = size(bounds, horizontal);
      mids.push(rowStart + rowSize / 2);
      rows.push({
        id: tab.id,
        pinned: tab.pinned,
        groupId: tab.group?.id,
        headerStart,
        headerSize,
        visible,
        start: rowStart,
        size: rowSize,
      });
    }
    if (rows.length !== tabs.length || cursor !== items.length) {
      measured = null;
      return false;
    }
    let pointerOffset = null;
    if (local && !draggingGroup) {
      const row = rows[source];
      pointerOffset =
        local.preservePointerOffset && measured?.dragId === dragId
          ? measured.pointerOffset
          : Math.min(row.size, Math.max(0, local.pointer - origin - row.start));
    }
    measured = {
      dragId,
      draggingGroup,
      horizontal,
      snapshot: Object.isFrozen(tabs) ? tabs : null,
      sourceIndex: source,
      movingIds:
        measured?.snapshot === tabs && measured.sourceIndex === source
          ? measured.movingIds
          : getTabDragIds(tabs, local?.tabId ?? null),
      split,
      headers,
      mids,
      rows,
      pinnedItemSize: partitionItemSize(rows, 0, split),
      regularItemSize: partitionItemSize(rows, split, rows.length),
      pointerOffset,
      pinnedScroll: scroll(pinned, horizontal) ?? 0,
      regularScroll: scroll(regular, horizontal) ?? 0,
    };
    return true;
  }

  function itemSize(partition: HTMLElement, pinned: boolean): number {
    const { horizontal } = read();
    if (measured?.horizontal === horizontal) {
      const measuredSize = pinned
        ? measured.pinnedItemSize
        : measured.regularItemSize;
      if (measuredSize > 0) return measuredSize;
    }
    const row =
      partition.querySelector<HTMLElement>(
        '[data-fennevia-tab-item]:not([data-fennevia-drag-collapsed="true"])',
      ) ?? partition.querySelector<HTMLElement>("[data-fennevia-tab-group]");
    return row ? size(row.getBoundingClientRect(), horizontal) : 0;
  }

  // A missing pointer means an external append from the content area.
  function resolve(
    list: HTMLElement,
    drag: TabDragSnapshot,
    localId: string | null,
    pointer?: number,
  ): DropGeometry | null {
    const { tabs, horizontal, pinned, regular, draggingGroup = false } = read();
    const local = drag.source === "same-window";
    const matches =
      measured?.dragId === drag.id &&
      measured.draggingGroup === draggingGroup &&
      measured.horizontal === horizontal &&
      (measured.snapshot === tabs ||
        (measured.rows.length === tabs.length &&
          measured.rows.every(
            (row, index) =>
              row.id === tabs[index].id &&
              row.pinned === tabs[index].pinned &&
              row.groupId === tabs[index].group?.id &&
              row.visible === isTabVisible(tabs[index]),
          )));
    // Only an external target may be remeasured after its tab list changes.
    if (!matches && (local || !capture(list, drag.id))) return null;
    if (!measured) return null;
    // App snapshots are immutable. Revalidate layout and refresh selection
    // once per new snapshot, not once per pointer or auto-scroll event.
    if (measured.snapshot !== tabs) {
      measured = {
        ...measured,
        snapshot: Object.isFrozen(tabs) ? tabs : null,
        movingIds: getTabDragIds(tabs, localId),
      };
    }
    const {
      rows,
      pointerOffset,
      pinnedScroll,
      regularScroll,
      mids,
      headers,
      split,
      sourceIndex,
      movingIds,
    } = measured;
    const listBounds = list.getBoundingClientRect();
    const origin = start(listBounds, horizontal);
    const pinnedDelta =
      pinnedScroll - (scroll(pinned, horizontal) ?? pinnedScroll);
    const regularDelta =
      regularScroll - (scroll(regular, horizontal) ?? regularScroll);
    const position = (row: MeasuredRow, start = row.start) =>
      start + (row.pinned ? pinnedDelta : regularDelta);
    // The first slot in a group precedes its heading even if the first
    // member is visible. Hit testing still uses the member's own midpoint.
    const before = (row: MeasuredRow) => position(row, row.headerStart);
    const partition = (drag.pinned ? pinned : regular)?.getBoundingClientRect();
    const bounds =
      partition && size(partition, horizontal) > 0 ? partition : listBounds;
    const lowerBound = start(bounds, horizontal);
    const upperBound = horizontal ? bounds.right : bounds.bottom;
    const normalized =
      pointer === undefined
        ? null
        : normalizeTabDropPointerY(pointer, lowerBound, upperBound);
    // Compare the pointer in the measured partition's coordinate system.
    const partitionOrigin = origin + (drag.pinned ? pinnedDelta : regularDelta);
    const end = drag.pinned ? split : rows.length;
    if (local && !draggingGroup) {
      if (!localId || pointer === undefined) return null;
      const source = rows[sourceIndex];
      if (!source || source.id !== localId || source.pinned !== drag.pinned)
        return null;
      const handle = tabs[sourceIndex];
      let groupTargetId: string | undefined;
      let createTargetId: string | undefined;
      let hit = normalized;
      if (
        !drag.pinned &&
        !handle.split &&
        movingIds.size === drag.count &&
        (!handle.multiselected || drag.count > 1) &&
        pointer >= lowerBound &&
        pointer < upperBound
      ) {
        if (drag.count === 1 && !handle.group) {
          createTargetId = creationTarget(
            tabs,
            measured,
            pointer - partitionOrigin,
          );
        }
        // Test the actual heading before edge snapping. Otherwise the first
        // or last heading can fall entirely inside the magnetic reorder zone.
        for (const index of headers) {
          const row = rows[index];
          if (
            !row.headerSize ||
            row.pinned ||
            row.groupId === source.groupId ||
            tabs[index].group?.canAdd !== true
          )
            continue;
          const offset = pointer - origin - before(row);
          if (offset < 0 || offset >= row.headerSize) continue;
          hit = pointer;
          if (
            offset >= row.headerSize / 4 &&
            offset < (3 * row.headerSize) / 4 &&
            (drag.count === 1 ||
              !tabs.some(
                (tab) =>
                  movingIds.has(tab.id) &&
                  (tab.split || tab.group?.id === row.groupId),
              ))
          ) {
            groupTargetId = row.id;
          }
          break;
        }
      }
      const targetIndex =
        groupTargetId || hit === null
          ? null
          : resolveTabDropIndex(
              tabs,
              localId,
              mids,
              hit - partitionOrigin,
              movingIds,
              sourceIndex,
              split,
            );
      const preview = resolveTabDropPreview(
        tabs,
        localId,
        targetIndex,
        movingIds,
        sourceIndex,
      );
      let translation = null;
      if (pointerOffset !== null) {
        let first = drag.pinned ? 0 : split;
        let last = end - 1;
        const collapsed = (index: number) =>
          rows[index].size < 1 &&
          index !== sourceIndex &&
          movingIds.has(rows[index].id);
        while (first < last && collapsed(first)) first++;
        while (last > first && collapsed(last)) last--;
        const lower = before(rows[first]);
        const upper = Math.max(
          lower,
          position(rows[last]) + rows[last].size - source.size,
        );
        translation = resolveDraggedTabTranslateY(
          position(source),
          pointer - origin,
          pointerOffset,
          lower,
          upper,
        );
      }
      // For an "after" drop the preceding row shifts by the dragged tab's
      // size. A folded heading may be much narrower than the tab it replaces.
      const markerRow = preview && rows[preview.index];
      return {
        targetIndex,
        ...(groupTargetId ? { groupTargetId } : {}),
        ...(createTargetId ? { createTargetId } : {}),
        translation,
        position: preview?.position ?? null,
        marker: !markerRow
          ? null
          : preview.position === "before"
            ? before(markerRow)
            : position(markerRow) + markerRow.size - source.size,
      };
    }

    let targetIndex: number | null;
    if (local) {
      if (
        drag.pinned ||
        !localId ||
        rows[sourceIndex]?.id !== localId ||
        normalized === null
      )
        return null;
      targetIndex = groupSlot(tabs, measured, normalized - partitionOrigin);
      if (targetIndex === null) {
        return { targetIndex, translation: null, position: null, marker: null };
      }
    } else {
      targetIndex =
        pointer === undefined
          ? end
          : normalized === null
            ? null
            : resolveExternalTabDropIndex(
                tabs,
                mids,
                normalized - partitionOrigin,
                drag.pinned,
                split,
              );
      if (targetIndex === null) return null;
    }
    const append = targetIndex === end;
    const lastRow = rows[end - 1];
    const hasRows = lastRow?.pinned === drag.pinned;
    const marker = !append
      ? before(rows[targetIndex])
      : hasRows
        ? position(lastRow) + lastRow.size
        : Math.max(0, start(bounds, horizontal) - origin);
    return {
      targetIndex,
      translation: null,
      marker,
      position: !hasRows ? null : append ? "after" : "before",
    };
  }

  return {
    capture,
    itemSize,
    resolve,
    clear() {
      measured = null;
    },
  };
}
