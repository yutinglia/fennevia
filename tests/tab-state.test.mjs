import assert from "node:assert/strict";
import { test } from "bun:test";

import {
  createBrowserTabsState,
  createBrowserTabsStateAdapter,
  maximumTabGroupLabelLength,
  maximumTabTitleLength,
  reduceBrowserTabsState,
} from "../src/app/tab-state.ts";

const firstTab = Object.freeze({
  id: "tab-registry-1-handle-1",
  loading: false,
  pinned: false,
  selected: true,
  title: "First",
});

test("tab state copies only ordinary fields into frozen ordered snapshots", () => {
  const privilegedHandle = { native: true };
  const state = createBrowserTabsState([
    {
      ...firstTab,
      privilegedHandle,
      title: "x".repeat(maximumTabTitleLength + 20),
    },
  ]);

  assert.equal(state.tabs[0].title.length, maximumTabTitleLength);
  assert.equal("privilegedHandle" in state.tabs[0], false);
  assert.doesNotMatch(JSON.stringify(state), /privilegedHandle|native/u);
  assert.ok(Object.isFrozen(state));
  assert.ok(Object.isFrozen(state.tabs));
  assert.ok(Object.isFrozen(state.tabs[0]));
});

test("tab state copies bounded indicator fields and rejects invalid values", () => {
  const state = createBrowserTabsState([
    {
      ...firstTab,
      attention: true,
      audio: "playing",
      container: { color: "blue", label: "Personal".repeat(20) },
      crashed: true,
      multiselected: true,
      pictureInPicture: true,
      sharing: "microphone",
    },
  ]);
  assert.equal(state.tabs[0].audio, "playing");
  assert.equal(state.tabs[0].attention, true);
  assert.equal(state.tabs[0].multiselected, true);
  assert.equal(
    "multiselected" in createBrowserTabsState([{ ...firstTab }]).tabs[0],
    false,
  );
  assert.equal(
    "multiselected" in
      createBrowserTabsState([{ ...firstTab, multiselected: false }]).tabs[0],
    false,
  );
  assert.equal(state.tabs[0].crashed, true);
  assert.equal(state.tabs[0].pictureInPicture, true);
  assert.equal(state.tabs[0].sharing, "microphone");
  assert.equal(state.tabs[0].container.color, "blue");
  assert.equal(state.tabs[0].container.label.length, 80);
  assert.throws(
    () => createBrowserTabsState([{ ...firstTab, audio: "loud" }]),
    /FENNEVIA_TAB_STATE_SNAPSHOT_INVALID/u,
  );
  assert.throws(
    () => createBrowserTabsState([{ ...firstTab, sharing: "browser" }]),
    /FENNEVIA_TAB_STATE_SNAPSHOT_INVALID/u,
  );
  assert.throws(
    () => createBrowserTabsState([{ ...firstTab, crashed: "yes" }]),
    /FENNEVIA_TAB_STATE_SNAPSHOT_INVALID/u,
  );
  assert.throws(
    () =>
      createBrowserTabsState([
        { ...firstTab, container: { color: "neon", label: "X" } },
      ]),
    /FENNEVIA_TAB_STATE_SNAPSHOT_INVALID/u,
  );
  assert.strictEqual(
    reduceBrowserTabsState(state, { open: true, type: "context-menu" }),
    state,
  );
});

test("tab groups and split views keep bounded display data and no native references", () => {
  const group = {
    id: "unit-1",
    color: "green",
    label: "G".repeat(100),
    collapsed: true,
    canToggle: true,
    canEdit: true,
    canAdd: false,
    canMove: true,
    visible: true,
    nativeGroup: {},
  };
  const split = {
    id: "unit-2",
    side: 0,
    active: true,
    canUnsplit: true,
    nativeWrapper: {},
  };
  const { tabs } = createBrowserTabsState([
    { ...firstTab, group, split },
    {
      ...firstTab,
      group,
      id: "tab-2",
      selected: false,
      split: { ...split, side: 1, active: false },
    },
  ]);
  assert.equal(tabs[0].group.label.length, maximumTabGroupLabelLength);
  assert.equal(tabs[0].group.canEdit, true);
  assert.equal(tabs[0].group.canAdd, false);
  assert.equal(tabs[0].group.canMove, true);
  assert.equal(tabs[1].split.side, 1);
  assert.ok(Object.isFrozen(tabs[0].group));
  assert.ok(Object.isFrozen(tabs[1].split));
  assert.doesNotMatch(JSON.stringify(tabs), /nativeGroup|nativeWrapper/u);
  for (const invalid of [
    { group: { ...group, id: "" } },
    { group: { ...group, color: "violet" } },
    { group: { ...group, canAdd: 1 } },
    { group: { ...group, canMove: "yes" } },
    { group: { ...group, canEdit: {} } },
    { group: { ...group, visible: false, collapsed: false } },
    { group: { ...group, visible: false, canToggle: false } },
    { split: { ...split, side: 2 } },
    { split: { ...split, active: 1 } },
    { split: { ...split, canUnsplit: null } },
  ]) {
    assert.throws(
      () => createBrowserTabsState([{ ...firstTab, ...invalid }]),
      /FENNEVIA_TAB_STATE_SNAPSHOT_INVALID/u,
    );
  }
});

test("the reducer replaces order atomically and ignores stale revisions", () => {
  const initial = createBrowserTabsState([firstTab]);
  const secondTab = Object.freeze({
    id: "tab-registry-1-handle-2",
    loading: true,
    pinned: true,
    selected: false,
    title: "Second",
  });
  const updated = reduceBrowserTabsState(initial, {
    revision: 4,
    tabs: [secondTab, firstTab],
    type: "snapshot",
  });

  assert.deepEqual(
    updated.tabs.map((tab) => tab.id),
    [secondTab.id, firstTab.id],
  );
  assert.equal(updated.revision, 4);
  assert.strictEqual(
    reduceBrowserTabsState(updated, {
      revision: 3,
      tabs: [firstTab],
      type: "snapshot",
    }),
    updated,
  );
});

test("tab state rejects duplicate IDs and malformed events", () => {
  assert.throws(
    () => createBrowserTabsState(new Array(2)),
    /FENNEVIA_TAB_STATE_SNAPSHOT_INVALID/u,
  );
  assert.throws(
    () => createBrowserTabsState([firstTab, firstTab]),
    /FENNEVIA_TAB_STATE_ID_DUPLICATE/u,
  );
  assert.throws(
    () =>
      reduceBrowserTabsState(createBrowserTabsState([]), {
        revision: 0,
        tabs: [],
        type: "snapshot",
      }),
    /FENNEVIA_TAB_STATE_EVENT_INVALID/u,
  );
});

test("the adapter forwards actions, publishes reactive state, and disposes once", () => {
  const bridgeListeners = new Set();
  const actions = [];
  let bridgeUnsubscribeCount = 0;
  const bridge = Object.freeze({
    beginDrag(tabId) {
      actions.push(["beginDrag", tabId]);
      return "tab-transfer-00000001";
    },
    groupCreationDelay() {
      return 400;
    },
    previewTab(tabId, host) {
      actions.push(["previewTab", tabId, host]);
      return true;
    },
    stopPreview(host) {
      actions.push(["stopPreview", host]);
    },
    clearMultiSelect() {
      actions.push(["clearMultiSelect"]);
    },
    close(tabId) {
      actions.push(["close", tabId]);
    },
    dropDrag(index) {
      actions.push(["dropDrag", index]);
      return { index, kind: "adopted", tabId: "tab-registry-1-handle-3" };
    },
    dropInGroup(memberId) {
      actions.push(["dropInGroup", memberId]);
      return { index: 2, kind: "moved", tabId: firstTab.id };
    },
    openGroupEditor(memberId, host) {
      actions.push(["openGroupEditor", memberId, host]);
    },
    endDrag(dragId, options) {
      actions.push(["endDrag", dragId, options]);
      return "consumed";
    },
    inspectDrag() {
      actions.push(["inspectDrag"]);
      return {
        count: 1,
        id: "tab-transfer-00000001",
        pinned: false,
        source: "same-window",
      };
    },
    open(options) {
      actions.push(["open", options]);
      return "tab-registry-1-handle-2";
    },
    pin(tabId) {
      actions.push(["pin", tabId]);
    },
    move(tabId, index) {
      actions.push(["move", tabId, index]);
    },
    openContextMenu(tabId, point) {
      actions.push(["openContextMenu", tabId, point]);
    },
    select(tabId) {
      actions.push(["select", tabId]);
    },
    selectRange(tabId) {
      actions.push(["selectRange", tabId]);
    },
    activateKeepingMultiSelect(tabId) {
      actions.push(["activateKeepingMultiSelect", tabId]);
    },
    toggleMultiSelect(tabId) {
      actions.push(["toggleMultiSelect", tabId]);
    },
    snapshot() {
      return [firstTab];
    },
    subscribe(listener) {
      bridgeListeners.add(listener);
      let active = true;
      return () => {
        if (!active) {
          return false;
        }
        active = false;
        bridgeListeners.delete(listener);
        bridgeUnsubscribeCount += 1;
        return true;
      };
    },
    unpin(tabId) {
      actions.push(["unpin", tabId]);
    },
    toggleMute(tabId) {
      actions.push(["toggleMute", tabId]);
    },
    toggleGroup(tabId) {
      actions.push(["toggleGroup", tabId]);
    },
    unsplit(tabId) {
      actions.push(["unsplit", tabId]);
    },
  });
  const adapter = createBrowserTabsStateAdapter(bridge);
  const [initial] = adapter.snapshot().tabs;
  assert.notStrictEqual(initial, firstTab);
  const container = { color: "cyan", label: "Personal" };
  const added = Object.freeze({
    ...firstTab,
    id: "tab-added",
    selected: false,
    container,
  });
  for (const listener of bridgeListeners) {
    listener({ revision: 1, tabs: [added, firstTab], type: "snapshot" });
    assert.strictEqual(adapter.snapshot().tabs[1], initial);
    container.color = "invalid";
    assert.throws(
      () =>
        listener({ revision: 2, tabs: [added, firstTab], type: "snapshot" }),
      /FENNEVIA_TAB_STATE_SNAPSHOT_INVALID/u,
    );
    assert.equal(adapter.snapshot().tabs[0].container.color, "cyan");
    assert.throws(
      () =>
        listener({ revision: 2, tabs: [firstTab, firstTab], type: "snapshot" }),
      /FENNEVIA_TAB_STATE_ID_DUPLICATE/u,
    );
  }
  const observed = [];
  const menuEvents = [];
  const dragEnds = [];
  const unsubscribe = adapter.subscribe((state) => observed.push(state));
  const unsubscribeMenu = adapter.subscribeContextMenu((open) =>
    menuEvents.push(open),
  );
  const unsubscribeDrag = adapter.subscribeDragEnd((id) => dragEnds.push(id));

  for (const listener of bridgeListeners) {
    listener({
      revision: 2,
      tabs: [{ ...firstTab, loading: true }],
      type: "snapshot",
    });
    listener({ open: true, type: "context-menu" });
    listener({ type: "drag-ended", id: "tab-transfer-00000001" });
    assert.throws(
      () => listener({ type: "drag-ended", id: "" }),
      /FENNEVIA_TAB_STATE_EVENT_INVALID/u,
    );
  }
  assert.equal(unsubscribeDrag(), true);
  assert.equal(unsubscribeDrag(), false);
  for (const listener of bridgeListeners) {
    listener({ type: "drag-ended", id: "tab-transfer-00000002" });
  }
  assert.deepEqual(dragEnds, ["tab-transfer-00000001"]);
  assert.equal(adapter.snapshot().tabs[0].loading, true);
  assert.equal(observed.length, 1);
  assert.deepEqual(menuEvents, [true]);

  const openedId = adapter.open({ selected: false });
  const dragId = adapter.beginDrag(openedId);
  assert.deepEqual(adapter.inspectDrag(), {
    count: 1,
    id: dragId,
    pinned: false,
    source: "same-window",
  });
  assert.deepEqual(adapter.dropDrag(1), {
    index: 1,
    kind: "adopted",
    tabId: "tab-registry-1-handle-3",
  });
  assert.equal(
    adapter.endDrag(dragId, {
      cancelled: false,
      screenX: 30,
      screenY: 40,
    }),
    "consumed",
  );
  adapter.select(openedId);
  adapter.selectRange(openedId);
  adapter.toggleMultiSelect(openedId);
  adapter.activateKeepingMultiSelect(openedId);
  adapter.pin(openedId);
  adapter.unpin(openedId);
  adapter.move(openedId, 1);
  adapter.toggleMute(openedId);
  adapter.toggleGroup(openedId);
  const host = {};
  assert.equal(adapter.groupCreationDelay(), 400);
  assert.equal(adapter.previewTab(openedId, host), true);
  adapter.stopPreview(host);
  adapter.openGroupEditor(openedId, host);
  assert.equal(adapter.dropInGroup(openedId).tabId, firstTab.id);
  adapter.unsplit(openedId);
  adapter.openContextMenu(openedId, { screenX: 10, screenY: 20 });
  adapter.close(openedId);
  assert.deepEqual(actions, [
    ["open", { selected: false }],
    ["beginDrag", openedId],
    ["inspectDrag"],
    ["dropDrag", 1],
    [
      "endDrag",
      "tab-transfer-00000001",
      { cancelled: false, screenX: 30, screenY: 40 },
    ],
    ["select", openedId],
    ["selectRange", openedId],
    ["toggleMultiSelect", openedId],
    ["activateKeepingMultiSelect", openedId],
    ["pin", openedId],
    ["unpin", openedId],
    ["move", openedId, 1],
    ["toggleMute", openedId],
    ["toggleGroup", openedId],
    ["previewTab", openedId, host],
    ["stopPreview", host],
    ["openGroupEditor", openedId, host],
    ["dropInGroup", openedId],
    ["unsplit", openedId],
    ["openContextMenu", openedId, { screenX: 10, screenY: 20 }],
    ["close", openedId],
  ]);

  assert.equal(unsubscribe(), true);
  assert.equal(unsubscribe(), false);
  assert.equal(unsubscribeMenu(), true);
  assert.equal(adapter.dispose(), true);
  assert.equal(adapter.dispose(), false);
  assert.equal(bridgeUnsubscribeCount, 1);
  assert.deepEqual(adapter.snapshot().tabs, []);
  assert.deepEqual(adapter.status(), {
    disposed: true,
    revision: 2,
    subscriberCount: 0,
    tabCount: 0,
  });
  assert.throws(
    () => adapter.select(firstTab.id),
    /FENNEVIA_TAB_STATE_DISPOSED/u,
  );
});
