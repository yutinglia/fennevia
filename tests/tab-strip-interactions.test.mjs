// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";
import { test } from "bun:test";
import { tick } from "svelte";

import { createTabDragGeometry } from "../src/shell/features/tabs/tab-drag-geometry.ts";
import { createTabFocus } from "../src/shell/features/tabs/tab-focus.ts";

const external = {
  source: "other-window",
  id: "drag",
  pinned: false,
  count: 1,
};
const local = { ...external, source: "same-window" };

function createList(horizontal = false) {
  let origin = 100;
  const rect = (offset, size) =>
    horizontal
      ? { left: origin + offset, right: origin + offset + size, width: size }
      : { top: origin + offset, bottom: origin + offset + size, height: size };
  const viewport = (offset, size) => ({
    scrollTop: 0,
    scrollLeft: 0,
    getBoundingClientRect: () => rect(offset, size),
  });
  const strip = {
    horizontal,
    tabs: ["p", "q", "a", "b", "c", "d"].map((id, i) => ({
      id,
      pinned: i < 2,
    })),
    pinned: viewport(0, 80),
    regular: viewport(80, 160),
  };
  const rows = strip.tabs.map((_, index) => viewport(index * 40, 40));
  const list = { ...viewport(0, 240), querySelectorAll: () => rows };
  const geometry = createTabDragGeometry(() => strip);
  return {
    geometry,
    list,
    strip,
    rows,
    viewport,
    move: () => {
      origin += 20;
    },
  };
}

for (const horizontal of [false, true]) {
  test(`a new group candidate preserves the ordinary drop slot in a ${horizontal ? "row" : "column"}`, () => {
    const { geometry, list, strip, rows, viewport } = createList(horizontal);
    assert.ok(geometry.capture(list, local.id, { tabId: "d", pointer: 310 }));
    const drop = (at) => geometry.resolve(list, local, "d", at);
    assert.deepEqual(drop(240), {
      createTargetId: "b",
      targetIndex: 4,
      translation: -70,
      position: "before",
      marker: 160,
    });
    // A shifted row passing under the pointer cannot change the candidate.
    rows[3] = viewport(160, 40);
    assert.equal(drop(241).createTargetId, "b");
    assert.equal(drop(229).createTargetId, undefined);
    assert.equal(drop(251).createTargetId, undefined);
    assert.equal(drop(200).createTargetId, "a");
    assert.equal(drop(320).createTargetId, undefined);
    assert.equal(drop(160).createTargetId, undefined);
    strip.regular[horizontal ? "scrollLeft" : "scrollTop"] = 25;
    assert.equal(drop(215).createTargetId, "b");
    assert.equal(drop(240).createTargetId, undefined);
    assert.equal(
      geometry.resolve(list, external, null, 215).createTargetId,
      undefined,
    );
  });

  for (const collapsed of [false, true]) {
    test(`a whole ${collapsed ? "folded" : "expanded"} group uses original insertion slots in a ${horizontal ? "row" : "column"}`, () => {
      const { geometry, list, strip, rows, viewport } = createList(horizontal);
      strip.draggingGroup = true;
      const group = { id: "moving", collapsed, visible: !collapsed };
      strip.tabs[3].group = strip.tabs[4].group = group;
      if (collapsed) rows.pop();
      else rows.push(viewport(240, 40));
      strip.regular = viewport(80, 200);
      assert.equal(
        geometry.capture(list, local.id, { tabId: "a", pointer: 200 }),
        false,
      );
      assert.equal(
        geometry.capture(list, local.id, { tabId: "c", pointer: 240 }),
        false,
      );
      assert.ok(geometry.capture(list, local.id, { tabId: "b", pointer: 240 }));
      const drop = (at) =>
        geometry.resolve(list, { ...local, count: 2 }, "b", at);
      assert.deepEqual(drop(183), {
        targetIndex: 2,
        translation: null,
        position: "before",
        marker: 80,
      });
      for (const at of [219, 240, 258]) {
        assert.deepEqual(drop(at), {
          targetIndex: null,
          translation: null,
          position: null,
          marker: null,
        });
      }
      assert.deepEqual(drop(378), {
        targetIndex: 6,
        translation: null,
        position: "after",
        marker: collapsed ? 200 : 280,
      });
      strip.draggingGroup = false;
      assert.equal(drop(183), null);
    });
  }

  test(`clipped pinned rows do not shadow regular drops in a ${horizontal ? "row" : "column"}`, () => {
    const { geometry, list, strip, rows, viewport } = createList(horizontal);
    // A pinned row scrolled out of view can still report a midpoint beyond
    // the pointer in the neighboring partition.
    rows[1] = viewport(160, 40);
    const at = (point) => geometry.resolve(list, external, null, point);
    assert.equal(at(225).targetIndex, 3);
    assert.equal(at(225).marker, 120);
    assert.ok(geometry.capture(list, local.id, { tabId: "d", pointer: 310 }));
    assert.equal(geometry.resolve(list, local, "d", 225).targetIndex, 3);
    strip.regular[horizontal ? "scrollLeft" : "scrollTop"] = 30;
    assert.equal(geometry.resolve(list, local, "d", 225).targetIndex, 4);
    assert.equal(at(225).targetIndex, 4);
  });

  for (const collapsed of [false, true]) {
    test(`only the middle of a ${collapsed ? "folded" : "visible"} group heading accepts a tab in a ${horizontal ? "row" : "column"}`, () => {
      const { geometry, list, strip, rows, viewport, move } =
        createList(horizontal);
      const group = {
        id: "group",
        collapsed,
        visible: !collapsed,
        canAdd: true,
      };
      for (const index of [2, 3]) strip.tabs[index].group = group;
      // Heading at 180..220, including the strip's first 32px magnetic zone.
      if (collapsed) rows.pop();
      else rows.push(viewport(240, 40));
      strip.regular = viewport(80, 220);
      const pointer = collapsed ? 270 : 350;
      assert.ok(geometry.capture(list, local.id, { tabId: "d", pointer }));
      const drop = (at) => geometry.resolve(list, local, "d", at);
      assert.equal(drop(189).targetIndex, 2);
      assert.equal(drop(189).marker, 80);
      assert.deepEqual(drop(200), {
        groupTargetId: "a",
        targetIndex: null,
        translation: 200 - pointer,
        position: null,
        marker: null,
      });
      assert.equal(drop(211).targetIndex, collapsed ? 4 : 2);
      assert.equal(drop(211).groupTargetId, undefined);
      assert.equal(drop(230).groupTargetId, undefined);
      strip.regular[horizontal ? "scrollLeft" : "scrollTop"] = 14;
      assert.equal(drop(186).groupTargetId, "a");
      assert.equal(drop(178).groupTargetId, undefined);
      move();
      assert.equal(drop(206).groupTargetId, "a");
      assert.equal(
        geometry.resolve(list, external, null, 206).groupTargetId,
        undefined,
      );
    });
  }

  test(`a collapsed group keeps native drop indices in a ${horizontal ? "row" : "column"}`, () => {
    const { geometry, list, strip, rows } = createList(horizontal);
    const group = {
      id: "group",
      collapsed: true,
      visible: false,
      canToggle: true,
    };
    for (const index of [2, 3]) strip.tabs[index].group = group;
    // p, q, group header (a and b folded), c, d
    const [hidden] = rows.splice(3, 1);
    const header = rows[2].getBoundingClientRect();
    rows[2].getBoundingClientRect = () => ({
      ...header,
      height: 30,
      width: 30,
    });
    const externalAt = (point) => geometry.resolve(list, external, null, point);
    assert.deepEqual(externalAt(181), {
      targetIndex: 2,
      translation: null,
      marker: 80,
      position: "before",
    });
    assert.equal(geometry.itemSize(strip.regular, false), 40);
    assert.equal(externalAt(240).targetIndex, 4);
    assert.equal(externalAt(240).marker, 160);
    assert.equal(externalAt(360).targetIndex, 6);
    assert.equal(
      geometry.capture(list, local.id, { tabId: "a", pointer: 190 }),
      false,
    );
    assert.ok(geometry.capture(list, local.id, { tabId: "c", pointer: 275 }));
    assert.equal(geometry.resolve(list, local, "c", 181).targetIndex, 2);
    assert.equal(geometry.resolve(list, local, "c", 181).marker, 80);
    assert.equal(geometry.resolve(list, local, "c", 240).targetIndex, null);
    // A selection may reveal a member without changing any native indices.
    strip.tabs[3].selected = true;
    rows.splice(3, 0, hidden);
    assert.equal(geometry.resolve(list, local, "c", 181), null);
    assert.equal(externalAt(225).targetIndex, 3);
    assert.equal(externalAt(270).targetIndex, 4);
    assert.equal(externalAt(330).targetIndex, 6);
  });

  test(`a drop before an expanded group starts at the heading in a ${horizontal ? "row" : "column"}`, () => {
    const { geometry, list, strip, rows, viewport } = createList(horizontal);
    const group = { id: "group", collapsed: false, visible: true };
    for (const index of [2, 3]) strip.tabs[index].group = group;
    // p, q, narrow heading, a, b, c, d
    rows.splice(
      2,
      4,
      viewport(80, 24),
      ...[104, 144, 184, 224].map((offset) => viewport(offset, 40)),
    );
    const externalAt = (point) => geometry.resolve(list, external, null, point);
    assert.equal(externalAt(184).marker, 80);
    assert.equal(externalAt(219).marker, 80);
    assert.equal(externalAt(225).marker, 144);
    assert.ok(geometry.capture(list, local.id, { tabId: "c", pointer: 290 }));
    assert.deepEqual(geometry.resolve(list, local, "c", 181), {
      targetIndex: 2,
      translation: -104,
      marker: 80,
      position: "before",
    });
    strip.regular[horizontal ? "scrollLeft" : "scrollTop"] = 12;
    assert.equal(geometry.resolve(list, local, "c", 181).marker, 68);
    assert.equal(externalAt(181).marker, 68);
  });

  test(`moving past a folded heading reserves the source size in a ${horizontal ? "row" : "column"}`, () => {
    const { geometry, list, strip, rows, viewport } = createList(horizontal);
    const group = { id: "group", collapsed: true, visible: false };
    for (const index of [3, 4]) strip.tabs[index].group = group;
    // p, q, a, narrow heading (b and c folded), d
    rows.splice(3, 3, viewport(120, 24), viewport(144, 40));
    assert.ok(geometry.capture(list, local.id, { tabId: "a", pointer: 190 }));
    assert.deepEqual(geometry.resolve(list, local, "a", 238), {
      targetIndex: 4,
      translation: 48,
      marker: 104,
      position: "after",
    });
  });

  test(`drag hit testing follows list movement and independent ${horizontal ? "horizontal" : "vertical"} scroll`, () => {
    const { geometry, list, strip, move } = createList(horizontal);
    const axis = horizontal ? "scrollLeft" : "scrollTop";
    const target = (pointer) => geometry.resolve(list, external, null, pointer);
    assert.deepEqual(target(225), {
      targetIndex: 3,
      translation: null,
      marker: 120,
      position: "before",
    });
    assert.equal(geometry.itemSize(strip.regular, false), 40);
    strip.pinned[axis] = 30;
    assert.equal(target(225).targetIndex, 3);
    assert.equal(
      geometry.resolve(list, { ...external, pinned: true }, null).marker,
      50,
    );
    strip.regular[axis] = 30;
    assert.equal(target(225).targetIndex, 4);
    assert.equal(target(225).marker, 130);
    move();
    assert.equal(target(245).targetIndex, 4);
    assert.equal(target(245).marker, 130);
    assert.equal(target(Number.NaN), null);
    assert.deepEqual(target(), {
      targetIndex: 6,
      translation: null,
      marker: 210,
      position: "after",
    });
  });
}

test("a stationary drop slot keeps its preview across pointer updates and rechecks new snapshots", () => {
  const { geometry, list, strip } = createList();
  strip.tabs = Object.freeze(strip.tabs.map(Object.freeze));
  assert.ok(geometry.capture(list, local.id, { tabId: "d", pointer: 310 }));
  const localAt = (point) => geometry.resolve(list, local, "d", point);
  const first = localAt(265);
  assert.equal(first.targetIndex, 4);
  assert.equal(localAt(266).marker, first.marker);
  assert.notEqual(localAt(266).translation, first.translation);
  assert.notEqual(localAt(225).marker, first.marker);
  strip.tabs = Object.freeze(
    strip.tabs.map((tab, index) =>
      Object.freeze({ ...tab, multiselected: index >= 4 }),
    ),
  );
  assert.equal(localAt(265).targetIndex, null);
  strip.tabs = Object.freeze([
    ...strip.tabs.slice(0, 4),
    strip.tabs[5],
    strip.tabs[4],
  ]);
  assert.equal(localAt(265), null);
  const other = { ...external, id: "different" };
  const externalAt = (point) => geometry.resolve(list, other, null, point);
  assert.equal(externalAt(225).marker, externalAt(226).marker);
  assert.notEqual(externalAt(225).marker, externalAt(265).marker);
});

test("group entry requires the native capability and ordinary tabs from outside the group", () => {
  const { geometry, list, strip, rows, viewport } = createList();
  const group = { id: "group", collapsed: false, visible: true, canAdd: true };
  for (const index of [2, 3]) strip.tabs[index].group = group;
  rows.push(viewport(240, 40));
  const drop = (tabId, drag = local) => {
    assert.ok(geometry.capture(list, drag.id, { tabId, pointer: 310 }));
    return geometry.resolve(list, drag, tabId, 200);
  };
  assert.equal(drop("p", { ...local, pinned: true }).groupTargetId, undefined);
  assert.equal(drop("b").groupTargetId, undefined);
  assert.equal(drop("c", { ...local, count: 2 }).groupTargetId, undefined);
  strip.tabs[4].multiselected = true;
  assert.equal(drop("c").groupTargetId, undefined);
  strip.tabs[5].multiselected = true;
  const multi = { ...local, count: 2 };
  assert.equal(drop("c", multi).groupTargetId, "a");
  strip.tabs[3].multiselected = true;
  assert.equal(drop("c", { ...multi, count: 3 }).groupTargetId, undefined);
  strip.tabs[3].multiselected = false;
  strip.tabs[5].split = { id: "other", side: 0 };
  assert.equal(drop("c", multi).groupTargetId, undefined);
  strip.tabs[5].multiselected = false;
  strip.tabs[4].multiselected = false;
  strip.tabs[4].split = { id: "pair", side: 0 };
  strip.tabs[5].split = { id: "pair", side: 1 };
  assert.equal(drop("c").groupTargetId, undefined);
  delete strip.tabs[4].split;
  delete strip.tabs[5].split;
  assert.equal(drop("c").groupTargetId, "a");
  group.canAdd = false;
  assert.equal(geometry.resolve(list, local, "c", 200).targetIndex, 2);
  delete group.canAdd;
  assert.equal(drop("c").groupTargetId, undefined);
});

test("creating a group excludes grouped or split members, pinned tabs and multiselections", () => {
  const { geometry, list, strip, rows, viewport } = createList();
  const drop = (id, point, drag = local) => {
    assert.ok(geometry.capture(list, drag.id, { tabId: id, pointer: 310 }));
    return geometry.resolve(list, drag, id, point).createTargetId;
  };
  assert.equal(drop("p", 160, { ...local, pinned: true }), undefined);
  strip.tabs[4].multiselected = strip.tabs[5].multiselected = true;
  assert.equal(drop("d", 240, { ...local, count: 2 }), undefined);
  assert.equal(drop("a", 280), undefined);
  strip.tabs[4].multiselected = strip.tabs[5].multiselected = false;
  strip.tabs[4].split = { id: "pair", side: 0 };
  strip.tabs[5].split = { id: "pair", side: 1 };
  assert.equal(drop("d", 240), undefined);
  assert.equal(drop("a", 280), undefined);
  delete strip.tabs[4].split;
  delete strip.tabs[5].split;
  strip.tabs[2].group = { id: "existing", collapsed: false, visible: true };
  rows.push(viewport(240, 40));
  assert.equal(drop("d", 200), undefined);
  assert.equal(drop("d", 240), undefined);
  assert.equal(drop("a", 280), undefined);
});

for (const neighbor of ["split", "group"]) {
  test(`a group crosses the entire neighboring ${neighbor} in either direction`, () => {
    for (const forward of [false, true]) {
      const { geometry, list, strip, rows } = createList();
      strip.draggingGroup = true;
      const from = forward ? 2 : 4;
      const other = forward ? 4 : 2;
      const group = { id: "moving", collapsed: true, visible: false };
      strip.tabs[from].group = strip.tabs[from + 1].group = group;
      if (neighbor === "split") {
        strip.tabs[other].split = { id: "pair", side: 0 };
        strip.tabs[other + 1].split = { id: "pair", side: 1 };
        rows.pop();
      } else {
        const target = {
          id: "other",
          collapsed: false,
          visible: true,
          canAdd: true,
        };
        strip.tabs[other].group = strip.tabs[other + 1].group = target;
      }
      const tabId = strip.tabs[from].id;
      assert.ok(geometry.capture(list, local.id, { tabId, pointer: 200 }));
      const point = (forward ? 260 : 220) + (neighbor === "group" ? 40 : 0);
      const result = geometry.resolve(list, local, tabId, point);
      assert.equal(result.targetIndex, forward ? 6 : 2);
      assert.equal(result.marker, forward ? rows.length * 40 : 80);
      assert.equal(result.groupTargetId, undefined);
      assert.equal(result.createTargetId, undefined);
      assert.equal(result.translation, null);
    }
  });
}

test("local drag tracks the grip after layout changes and rejects stale source rows", () => {
  const { geometry, list, strip, rows } = createList();
  const drag = (pointer) => geometry.resolve(list, local, "a", pointer);
  assert.equal(drag(190), null);
  assert.ok(geometry.capture(list, local.id, { tabId: "a", pointer: 188 }));
  assert.deepEqual(drag(193), {
    targetIndex: null,
    marker: null,
    translation: 5,
    position: null,
  });
  assert.equal(drag(90).translation, 0);
  assert.deepEqual(drag(380), {
    targetIndex: 5,
    marker: 200,
    translation: 120,
    position: "after",
  });
  strip.regular.scrollTop = 10;
  assert.equal(drag(193).translation, 15);
  geometry.capture(list, local.id, {
    tabId: "a",
    pointer: 211,
    preservePointerOffset: true,
  });
  assert.equal(drag(193).translation, 5);
  strip.tabs.reverse();
  assert.equal(drag(193), null);
  strip.tabs.reverse();
  strip.tabs[2].pinned = true;
  assert.equal(drag(193), null);
  strip.tabs[2].pinned = false;
  geometry.clear();
  assert.equal(drag(193), null);
  rows.pop();
  assert.equal(
    geometry.capture(list, local.id, { tabId: "a", pointer: 188 }),
    false,
  );
  assert.equal(geometry.resolve(list, external, null, 200), null);
});

test("out-of-order pinned tabs invalidate local and external drag geometry", () => {
  const { geometry, list, strip } = createList();
  const grip = { tabId: "p", pointer: 110 };
  const pinned = { ...local, pinned: true };
  assert.ok(geometry.capture(list, pinned.id, grip));
  strip.tabs.reverse();
  assert.equal(geometry.capture(list, pinned.id, grip), false);
  assert.equal(geometry.resolve(list, pinned, "p", 120), null);
  strip.tabs.reverse();
  assert.equal(geometry.resolve(list, pinned, "p", 120), null);
  strip.tabs[3].pinned = true;
  assert.equal(geometry.resolve(list, external, null, 200), null);
});

test("collapsed group members do not extend the visible drag range", () => {
  const { geometry, list, strip, rows } = createList();
  for (const index of [2, 3, 5]) strip.tabs[index].multiselected = true;
  const group = { ...local, count: 3 };
  const grip = { tabId: "b", pointer: 230 };
  geometry.capture(list, group.id, grip);
  rows[2].getBoundingClientRect = () => ({ top: 180, height: 0 });
  rows[3].getBoundingClientRect = () => ({ top: 180, height: 40 });
  rows[4].getBoundingClientRect = () => ({ top: 220, height: 40 });
  rows[5].getBoundingClientRect = () => ({ top: 300, height: 0 });
  geometry.capture(list, group.id, { ...grip, preservePointerOffset: true });
  assert.equal(geometry.resolve(list, group, "b", 205).translation, 15);
  const end = geometry.resolve(list, group, "b", 350);
  assert.equal(end.translation, 40);
  assert.equal(end.marker, 120);
  assert.equal(end.position, "after");
});

test("a split selected through one pane collapses both rows when dragging another selected tab", () => {
  const { geometry, list, strip, rows, viewport } = createList();
  strip.tabs[2].split = { id: "pair", side: 0 };
  strip.tabs[3].split = { id: "pair", side: 1 };
  strip.tabs[3].multiselected = strip.tabs[5].multiselected = true;
  const grip = { tabId: "d", pointer: 310 };
  const drag = { ...local, count: 2 };
  assert.ok(geometry.capture(list, drag.id, grip));
  // The native drag counts two selections, but the split moves as a unit.
  rows.splice(
    2,
    4,
    viewport(-100, 0),
    viewport(-100, 0),
    viewport(80, 40),
    viewport(120, 40),
  );
  assert.ok(
    geometry.capture(list, drag.id, { ...grip, preservePointerOffset: true }),
  );
  assert.deepEqual(geometry.resolve(list, drag, "d", 90), {
    targetIndex: 4,
    translation: -40,
    marker: 80,
    position: "before",
  });
});

test("an external drop can append into a newly displayed empty pinned partition", () => {
  const { geometry, list, strip, rows } = createList();
  strip.tabs.splice(0, 2);
  rows.splice(0, 2);
  const pinned = { ...external, pinned: true };
  assert.deepEqual(geometry.resolve(list, pinned, null), {
    targetIndex: 0,
    translation: null,
    position: null,
    marker: 0,
  });
  assert.equal(geometry.resolve(list, pinned, null, 340).targetIndex, 0);
});

function createFocusFixture() {
  const calls = [];
  const timers = [];
  const pending = [];
  const tabs = [{ id: "a" }, { id: "b", selected: true }];
  const view = {
    setTimeout(fn) {
      timers.push(fn);
      return timers.length;
    },
    clearTimeout(id) {
      calls.push(["cancel", id]);
    },
  };
  const document = { activeElement: null, defaultView: view };
  const root = {
    ownerDocument: document,
    contains: (node) => Boolean(node?.isConnected && !node.outside),
  };
  const button = (name) => ({
    isConnected: true,
    ownerDocument: document,
    closest(selector) {
      if (selector === "[data-fennevia-tab-item]")
        return { contains: (target) => target?.owner === name };
      if (
        (this.inert && selector.includes("[inert]")) ||
        (this.hidden && selector.includes("[hidden]"))
      )
        return this;
      return null;
    },
    focus(options) {
      assert.equal(options?.preventScroll, true);
      document.activeElement = this;
      calls.push(["focus", name]);
    },
    scrollIntoView() {
      calls.push(["scroll", name]);
    },
  });
  const focus = createTabFocus({
    root: () => root,
    tabs: () => tabs,
    setRoving: (id) => calls.push(["roving", id]),
    releaseHolds: () => calls.push(["release"]),
    reportAsyncError: (work) => pending.push(work),
  });
  return {
    focus,
    document,
    tabs,
    calls,
    timers,
    button,
    flush: () => Promise.all(pending),
  };
}

function keyboardSwitchFixture() {
  const { focus, document, tabs, calls, button } = createFocusFixture();
  const source = button("a");
  const target = button("b");
  focus.registerTabButton(source, "a");
  const binding = focus.registerTabButton(target, "b");
  document.activeElement = source;
  const select = (id) => {
    for (const tab of tabs) tab.selected = tab.id === id;
  };
  select("a");
  const switchTo = async (id) => {
    let onContentFocus;
    let cancellations = 0;
    focus.cancelDelayedFocus();
    focus.selectByKeyboard(id, (selected, callback) => {
      assert.equal(selected, id);
      select(selected);
      onContentFocus = callback;
      return () => cancellations++;
    });
    await focus.focusTab(id);
    return { onContentFocus, cancellations: () => cancellations };
  };
  return { focus, document, target, binding, select, switchTo, calls };
}

test("the strip opts into late focus repair only from the focused tab's key handler", async () => {
  const file = new URL(
    "../src/shell/features/tabs/TabStrip.svelte",
    import.meta.url,
  );
  const source = await Bun.file(file).text();
  assert.match(
    source,
    /onkeydown=\{\(event\) => handleTabKeydown\(event, tab\.id\)\}/u,
  );
  assert.match(
    source,
    /const handleTabKeydown\b[\s\S]*?const source = event\.currentTarget;\s*selectTab\(\s*action\.tabId,\s*null,\s*source instanceof HTMLElement &&\s*source\.ownerDocument\.activeElement === source,/u,
  );
  assert.match(
    source,
    /fromKeyboard = false,[\s\S]*?if \(fromKeyboard\) selectByKeyboard\(tabId, props\.tabs\.select\);\s*else props\.tabs\.select\(tabId\);/u,
  );
  assert.equal(source.match(/\bselectByKeyboard\(/gu)?.length, 1);
});

test("one late content handoff restores the selected button without another scroll", async () => {
  const { document, target, switchTo, calls } = keyboardSwitchFixture();
  const request = await switchTo("b");
  assert.equal(document.activeElement, target);
  document.activeElement = {};
  request.onContentFocus();
  assert.equal(document.activeElement, target);
  request.onContentFocus();
  assert.deepEqual(calls, [
    ["roving", "b"],
    ["focus", "b"],
    ["scroll", "b"],
    ["focus", "b"],
  ]);
});

test("reselecting a tab cannot reactivate its earlier content focus callback", async () => {
  const { document, target, switchTo, calls } = keyboardSwitchFixture();
  const old = await switchTo("b");
  const intermediate = await switchTo("a");
  const current = await switchTo("b");
  assert.equal(old.cancellations(), 1);
  assert.equal(intermediate.cancellations(), 1);
  document.activeElement = {};
  calls.length = 0;
  old.onContentFocus();
  intermediate.onContentFocus();
  assert.deepEqual(calls, []);
  current.onContentFocus();
  assert.equal(document.activeElement, target);
  assert.deepEqual(calls, [["focus", "b"]]);
});

for (const [reason, invalidate] of [
  ["cancelled", (f) => f.focus.cancelDelayedFocus()],
  ["disposed", (f) => f.focus.dispose()],
  ["unregistered", (f) => f.binding.destroy()],
  [
    "disconnected",
    (f) => {
      f.target.isConnected = false;
    },
  ],
  [
    "outside the surface",
    (f) => {
      f.target.outside = true;
    },
  ],
  [
    "hidden",
    (f) => {
      f.target.hidden = true;
    },
  ],
  [
    "inert",
    (f) => {
      f.target.inert = true;
    },
  ],
  ["no longer selected", (f) => f.select("a")],
]) {
  test(`a late switch cannot reclaim focus when the target is ${reason}`, async () => {
    const f = keyboardSwitchFixture();
    const request = await f.switchTo("b");
    const current = {};
    f.document.activeElement = current;
    f.calls.length = 0;
    invalidate(f);
    request.onContentFocus();
    assert.equal(f.document.activeElement, current);
    assert.deepEqual(f.calls, []);
    if (reason === "cancelled" || reason === "disposed")
      assert.equal(request.cancellations(), 1);
  });
}

test("tab focus survives moving a button between partitions in the same flush", async () => {
  const { focus, button, calls } = createFocusFixture();
  const old = focus.registerTabButton(button("old"), "a");
  const work = focus.focusTab("a");
  const current = button("new");
  const binding = focus.registerTabButton(current, "a");
  old.destroy();
  await work;
  binding.update("b");
  focus.scrollTab("a");
  focus.scrollTab("b");
  current.isConnected = false;
  focus.scrollTab("b");
  assert.deepEqual(calls, [
    ["roving", "a"],
    ["focus", "new"],
    ["scroll", "new"],
    ["scroll", "new"],
  ]);
});

test("only the last focus request in a flush can focus or scroll a row", async () => {
  const { focus, button, calls } = createFocusFixture();
  focus.registerTabButton(button("a"), "a");
  focus.registerTabButton(button("b"), "b");
  await Promise.all([
    focus.focusTab("a"),
    focus.focusTab("b"),
    focus.focusTab("a"),
  ]);
  assert.deepEqual(calls, [
    ["roving", "a"],
    ["roving", "b"],
    ["roving", "a"],
    ["focus", "a"],
    ["scroll", "a"],
  ]);
});

test("a new tab reveal defers only to a pending focus on the same row", async () => {
  const { focus, button, calls } = createFocusFixture();
  focus.registerTabButton(button("a"), "a");
  focus.registerTabButton(button("b"), "b");
  // TabOpen schedules its reveal before openTab asks for keyboard focus.
  const reveal = tick().then(() => focus.scrollTab("a"));
  const keyboard = focus.focusTab("a");
  focus.scrollTab("b");
  await Promise.all([reveal, keyboard]);
  assert.deepEqual(calls, [
    ["roving", "a"],
    ["scroll", "b"],
    ["focus", "a"],
    ["scroll", "a"],
  ]);
  focus.scrollTab("a");
  assert.equal(calls.length, 5);
  assert.deepEqual(calls.at(-1), ["scroll", "a"]);
});

test("cancellation during a render also invalidates an already fired close retry", async () => {
  const { focus, button, calls, timers, flush, document } =
    createFocusFixture();
  focus.registerTabButton(button("a"), "a");
  const selection = focus.focusTab("a");
  focus.cancelDelayedFocus();
  await selection;
  assert.deepEqual(calls, [["roving", "a"]]);

  focus.restoreFocusAfterClose("a");
  await flush();
  document.activeElement = null;
  calls.length = 0;
  timers[0]();
  focus.cancelDelayedFocus();
  await flush();
  assert.deepEqual(calls, [["roving", "a"]]);
});

test("a group collapse restores focus only for the disappearing tab or its own actions", () => {
  const { focus, button, document } = createFocusFixture();
  const selected = button("selected");
  const binding = focus.registerTabButton(selected, "selected");
  document.activeElement = selected;
  assert.equal(focus.hasTabFocus("selected"), true);
  document.activeElement = { owner: "selected" };
  assert.equal(focus.hasTabFocus("selected"), true);
  document.activeElement = { owner: "group" };
  assert.equal(focus.hasTabFocus("selected"), false);
  binding.destroy();
  assert.equal(focus.hasTabFocus("selected"), false);
});

test("close retry holds focus until reconciliation and uses the live selection", async () => {
  const { focus, button, tabs, document, flush, timers, calls } =
    createFocusFixture();
  focus.registerTabButton(button("a"), "a");
  focus.registerTabButton(button("b"), "b");
  focus.restoreFocusAfterClose("a");
  await flush();
  document.activeElement = null;
  focus.releaseSurfaceFocus();
  tabs.shift();
  timers[0]();
  await flush();
  focus.releaseSurfaceFocus();
  assert.deepEqual(calls, [
    ["roving", "a"],
    ["focus", "a"],
    ["scroll", "a"],
    ["roving", "b"],
    ["focus", "b"],
    ["scroll", "b"],
  ]);
  document.activeElement = null;
  focus.releaseSurfaceFocus();
  assert.deepEqual(calls.slice(-2), [["release"], ["roving", "b"]]);
});

test("a live close retry releases holds when its final row disappeared", async () => {
  const { focus, button, tabs, document, flush, timers, calls } =
    createFocusFixture();
  const binding = focus.registerTabButton(button("a"), "a");
  focus.restoreFocusAfterClose("a");
  await flush();
  binding.destroy();
  tabs.length = 0;
  document.activeElement = null;
  timers[0]();
  await flush();
  assert.deepEqual(calls.slice(-2), [["release"], ["roving", null]]);
});

test("cancelled or disposed close retries cannot steal focus or release holds", async () => {
  const { focus, button, flush, timers, calls } = createFocusFixture();
  focus.registerTabButton(button("a"), "a");
  focus.restoreFocusAfterClose("a");
  focus.cancelDelayedFocus();
  timers[0]();
  focus.restoreFocusAfterClose("a");
  focus.dispose();
  timers[1]();
  await flush();
  focus.releaseSurfaceFocus();
  assert.deepEqual(calls, [
    ["roving", "a"],
    ["cancel", 1],
    ["roving", "a"],
    ["cancel", 2],
  ]);
});
