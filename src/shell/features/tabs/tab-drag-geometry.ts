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
  tabGroupSizeAtStart,
  type TabDropPreview,
} from "../../../app/tab-strip.ts";

type Strip = Readonly<{
  horizontal: boolean;
  tabs: readonly TabSnapshot[];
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
  horizontal: boolean;
  rows: readonly MeasuredRow[];
  pinnedScroll: number;
  regularScroll: number;
  pointerOffset: number | null;
}>;

export type DropGeometry = Readonly<{
  targetIndex: number | null;
  groupTargetId?: string;
  translation: number | null;
  preview: TabDropPreview;
  marker: number | null;
}>;

const start = (rect: DOMRect, horizontal: boolean) =>
  horizontal ? rect.left : rect.top;
const size = (rect: DOMRect, horizontal: boolean) =>
  horizontal ? rect.width : rect.height;
const scroll = (element: HTMLElement | undefined, horizontal: boolean) =>
  horizontal ? element?.scrollLeft : element?.scrollTop;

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
    const { tabs, horizontal, pinned, regular } = read();
    const items = list.querySelectorAll<HTMLElement>(
      "[data-fennevia-tab-item], [data-fennevia-tab-group]",
    );
    const source = local ? tabs.findIndex((tab) => tab.id === local.tabId) : -1;
    if (
      // The DOM renders every pinned row before the regular rows.
      tabs.some((tab, i) => tab.pinned && i > 0 && !tabs[i - 1].pinned) ||
      (local &&
        (source < 0 ||
          !isTabVisible(tabs[source]) ||
          !Number.isFinite(local.pointer)))
    ) {
      measured = null;
      return false;
    }
    const origin = start(list.getBoundingClientRect(), horizontal);
    // Folded members share the header's hit area or that of the last
    // visible member. Their slots still count in Firefox's native order.
    const rows: MeasuredRow[] = [];
    let cursor = 0;
    let bounds: DOMRect | undefined;
    for (const [index, tab] of tabs.entries()) {
      let headerStart: number | undefined;
      let headerSize: number | undefined;
      if (tabGroupSizeAtStart(tabs, index)) {
        bounds = items[cursor++]?.getBoundingClientRect();
        if (!bounds) break;
        headerStart = start(bounds, horizontal) - origin;
        headerSize = size(bounds, horizontal);
      }
      const visible = isTabVisible(tab);
      if (visible) bounds = items[cursor++]?.getBoundingClientRect();
      if (!bounds) break;
      rows.push({
        id: tab.id,
        pinned: tab.pinned,
        groupId: tab.group?.id,
        headerStart,
        headerSize,
        visible,
        start: start(bounds, horizontal) - origin,
        size: size(bounds, horizontal),
      });
    }
    if (rows.length !== tabs.length || cursor !== items.length) {
      measured = null;
      return false;
    }
    let pointerOffset = null;
    if (local) {
      const row = rows[source];
      pointerOffset =
        local.preservePointerOffset && measured?.dragId === dragId
          ? measured.pointerOffset
          : Math.min(row.size, Math.max(0, local.pointer - origin - row.start));
    }
    measured = {
      dragId,
      horizontal,
      rows,
      pointerOffset,
      pinnedScroll: scroll(pinned, horizontal) ?? 0,
      regularScroll: scroll(regular, horizontal) ?? 0,
    };
    return true;
  }

  function itemSize(partition: HTMLElement, pinned: boolean): number {
    const { horizontal } = read();
    if (measured?.horizontal === horizontal) {
      const first = measured.rows.find(
        (row) => row.pinned === pinned && row.visible && row.size > 0,
      );
      if (first) return first.size;
    }
    const row = partition.querySelector<HTMLElement>(
      '[data-fennevia-tab-item]:not([data-fennevia-drag-collapsed="true"])',
    );
    return row ? size(row.getBoundingClientRect(), horizontal) : 0;
  }

  // A missing pointer means an external append from the content area.
  function resolve(
    list: HTMLElement,
    drag: TabDragSnapshot,
    localId: string | null,
    pointer?: number,
  ): DropGeometry | null {
    const { tabs, horizontal, pinned, regular } = read();
    const local = drag.source === "same-window";
    const matches =
      measured?.dragId === drag.id &&
      measured.horizontal === horizontal &&
      measured.rows.length === tabs.length &&
      measured.rows.every(
        (row, index) =>
          row.id === tabs[index].id &&
          row.pinned === tabs[index].pinned &&
          row.groupId === tabs[index].group?.id &&
          row.visible === isTabVisible(tabs[index]),
      );
    // Only an external target may be remeasured after its tab list changes.
    if (!matches && (local || !capture(list, drag.id))) return null;
    if (!measured) return null;
    const { rows, pointerOffset, pinnedScroll, regularScroll } = measured;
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
    const mids = rows.map((row) => origin + position(row) + row.size / 2);
    const pinnedCount = rows.findIndex((row) => !row.pinned);
    const split = pinnedCount < 0 ? rows.length : pinnedCount;
    const end = drag.pinned ? split : rows.length;
    if (local) {
      if (!localId || pointer === undefined) return null;
      const sourceIndex = rows.findIndex((row) => row.id === localId);
      const source = rows[sourceIndex];
      if (!source || source.pinned !== drag.pinned) return null;
      const handle = tabs[sourceIndex];
      const movingIds = getTabDragIds(tabs, localId);
      let groupTargetId: string | undefined;
      let hit = normalized;
      if (
        !drag.pinned &&
        drag.count === 1 &&
        !handle.split &&
        !handle.multiselected &&
        pointer >= lowerBound &&
        pointer < upperBound
      ) {
        // Test the actual heading before edge snapping. Otherwise the first
        // or last heading can fall entirely inside the magnetic reorder zone.
        for (const [index, row] of rows.entries()) {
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
            offset < (3 * row.headerSize) / 4
          ) {
            groupTargetId = row.id;
          }
          break;
        }
      }
      const targetIndex =
        groupTargetId || hit === null
          ? null
          : resolveTabDropIndex(tabs, localId, mids, hit, movingIds);
      const preview = resolveTabDropPreview(
        tabs,
        localId,
        targetIndex,
        movingIds,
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
        translation,
        preview,
        marker: !markerRow
          ? null
          : preview.position === "before"
            ? before(markerRow)
            : position(markerRow) + markerRow.size - source.size,
      };
    }

    const targetIndex =
      pointer === undefined
        ? end
        : normalized === null
          ? null
          : resolveExternalTabDropIndex(tabs, mids, normalized, drag.pinned);
    if (targetIndex === null) return null;
    const append = targetIndex === end;
    const lastRow = rows[end - 1];
    const marker = !append
      ? before(rows[targetIndex])
      : lastRow?.pinned === drag.pinned
        ? position(lastRow) + lastRow.size
        : Math.max(0, start(bounds, horizontal) - origin);
    return {
      targetIndex,
      translation: null,
      marker,
      preview:
        end === 0
          ? null
          : {
              index: append ? end - 1 : targetIndex,
              position: append ? "after" : "before",
            },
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
