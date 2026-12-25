// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";

// The lifecycle harness supplies a fresh normal window in the marker-owned
// profile. Only fixed test results leave the chrome sandbox.
export async function runTabOrganizationProbe(client) {
  const evidence = await client.execute(
    `
    return (async () => {
      const check = (ok, code) => {
        if (!ok) throw new Error("FENNEVIA_TAB_ORGANIZATION_" + code);
      };
      const root = document.documentElement;
      const healthy = () => root.hasAttribute("data-fennevia-active") &&
        root.hasAttribute("data-fennevia-healthy") &&
        !root.hasAttribute("data-fennevia-failed") &&
        root.getAttribute("data-fennevia-state") === "active";
      const until = async (test, code) => {
        const deadline = Date.now() + 4000;
        for (;;) {
          check(healthy(), "HEALTH");
          if (test()) return;
          check(Date.now() < deadline, code);
          await new Promise(resolve => window.setTimeout(resolve, 20));
        }
      };
      const { PrivateBrowsingUtils } = ChromeUtils.importESModule(
        "resource://gre/modules/PrivateBrowsingUtils.sys.mjs"
      );
      const original = gBrowser.selectedTab;
      check(!PrivateBrowsingUtils.isWindowPrivate(window) && healthy() &&
        gBrowser.openTabs.length === 1 && gBrowser.openTabs[0] === original &&
        !original.pinned && !original.group && !original.splitview, "FIXTURE");
      const panel = document.querySelector('#fennevia-shell-left-root [data-fennevia-edge-panel="left"]');
      check(panel, "LEFT_PANEL");
      const rows = partition => Array.from(panel.querySelectorAll(
        '[data-fennevia-tab-partition="' + partition + '"] button[data-fennevia-tab][role="tab"]'
      ));
      const header = () => panel.querySelector('[data-fennevia-action="toggle-tab-group"]');
      const grouped = () => panel.querySelectorAll('[data-fennevia-tab-item][data-fennevia-group-color="blue"]');
      const side = position => panel.querySelector(
        '[data-fennevia-tab-item][data-fennevia-split-position="' + position + '"]'
      );
      const fixtures = [];
      const add = () => {
        const tab = gBrowser.addTrustedTab("about:blank", { skipAnimation: true });
        fixtures.push(tab);
        return tab;
      };
      const moveSelected = (partition, key) => {
        const button = rows(partition).find(row => row.getAttribute("aria-selected") === "true");
        button.focus();
        const event = new KeyboardEvent("keydown", {
          key, ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true, view: window,
        });
        button.dispatchEvent(event);
        check(event.defaultPrevented, "MOVE_KEY");
      };
      const moveToEdges = async partition => {
        const order = Array.from(gBrowser.openTabs);
        const tabs = order.filter(tab => tab.pinned === (partition === "pinned"));
        const moving = tabs.at(-1);
        check(tabs.length > 1 && fixtures.includes(moving), "MOVE_FIXTURE");
        gBrowser.selectedTab = moving;
        await until(() => rows(partition).at(-1)?.getAttribute("aria-selected") === "true", "MOVE_SELECTION");
        const first = order.indexOf(tabs[0]);
        // A repeated shortcut at the edge must stay consumed without moving a sibling.
        for (const key of ["Home", "Home", "End", "End"]) {
          const offset = key === "Home" ? 0 : tabs.length - 1;
          const expected = order.filter(tab => tab !== moving);
          expected.splice(first + offset, 0, moving);
          moveSelected(partition, key);
          await until(() => {
            const selected = rows(partition)[offset];
            return gBrowser.openTabs.length === expected.length &&
              expected.every((tab, index) => gBrowser.openTabs[index] === tab) &&
              gBrowser.selectedTab === moving && document.activeElement === selected &&
              selected?.getAttribute("aria-selected") === "true";
          }, key === "Home" ? "MOVE_HOME" : "MOVE_END");
        }
      };
      let group, split;
      try {
        gBrowser.pinTab(add());
        gBrowser.pinTab(add());
        const first = add();
        const second = add();
        gBrowser.selectedTab = first;
        if (getComputedStyle(panel).opacity !== "1") {
          window.dispatchEvent(new KeyboardEvent("keydown", {
            key: "ArrowLeft", altKey: true, ctrlKey: true, shiftKey: true,
            bubbles: true, cancelable: true,
          }));
        }
        await until(() => getComputedStyle(panel).opacity === "1" &&
          rows("pinned").length === 2 && rows("regular").length === 3, "INITIAL_ROWS");

        // Firefox 162 Tabbrowser.sys.mjs, tabgroup.mjs and tabsplitview.mjs.
        group = gBrowser.addTabGroup([first, second], { label: "Fennevia test", color: "blue" });
        await until(() => group && first.group === group && second.group === group &&
          header()?.getAttribute("data-fennevia-group-color") === "blue" &&
          header().getAttribute("aria-expanded") === "true" && grouped().length === 2, "GROUP_CREATE");
        header().click();
        await until(() => group.collapsed && header()?.getAttribute("aria-expanded") === "false" &&
          grouped().length === 1 && grouped()[0].getAttribute("data-fennevia-selected") === "true" &&
          gBrowser.selectedTab === first && group.tabs.length === 2, "GROUP_COLLAPSE");
        header().click();
        await until(() => !group.collapsed && header()?.getAttribute("aria-expanded") === "true" &&
          grouped().length === 2, "GROUP_EXPAND");
        group.ungroupTabs();
        await until(() => !first.group && !second.group && !header() && !grouped().length, "UNGROUP");

        split = gBrowser.addTabSplitView([first, second]);
        const activeSide = (tab, position) => split && gBrowser.activeSplitView === split &&
          gBrowser.selectedTab === tab && split.tabs[0] === first && split.tabs[1] === second &&
          side(position)?.getAttribute("data-fennevia-split-active") === "true" &&
          side(3 - position)?.getAttribute("data-fennevia-split-active") === "false";
        await until(() => activeSide(first, 1), "SPLIT_CREATE");
        gBrowser.selectedTab = original;
        const atEdge = index => gBrowser.openTabs.filter(tab => !tab.pinned)[index] === original &&
          rows("regular")[index]?.getAttribute("aria-selected") === "true" &&
          first.splitview === split && second.splitview === split && split.tabs[0] === first;
        await until(() => atEdge(0), "SPLIT_OUTSIDE");
        moveSelected("regular", "ArrowDown");
        await until(() => atEdge(2), "MOVE_PAST_SPLIT");
        moveSelected("regular", "ArrowUp");
        await until(() => atEdge(0), "MOVE_BEFORE_SPLIT");
        side(1).querySelector("button[data-fennevia-tab]").click();
        await until(() => activeSide(first, 1), "SPLIT_RESELECT");
        moveSelected("regular", "ArrowUp");
        await until(() => activeSide(first, 1) &&
          gBrowser.openTabs.at(-1) === original, "MOVE_SPLIT_BEFORE");
        side(2).querySelector("button[data-fennevia-tab]").click();
        await until(() => activeSide(second, 2), "SPLIT_SELECT");
        moveSelected("regular", "ArrowDown");
        await until(() => activeSide(second, 2) &&
          gBrowser.openTabs.at(-1) === second, "MOVE_SPLIT_AFTER");
        const separate = panel.querySelector('[data-fennevia-action="unsplit-tab"]');
        check(separate && !separate.disabled, "SPLIT_CONTROL");
        separate.click();
        await until(() => !gBrowser.activeSplitView && !first.splitview && !second.splitview &&
          !side(1) && !side(2) && rows("regular").length === 3, "SPLIT_REMOVE");
        await moveToEdges("regular");
        await moveToEdges("pinned");
      } finally {
        const failures = [];
        const cleanup = action => {
          try { action(); } catch (error) { failures.push(error); }
        };
        cleanup(() => { if (gBrowser.openTabs.includes(original)) gBrowser.selectedTab = original; });
        cleanup(() => { if (split?.isConnected) split.unsplitTabs(); });
        cleanup(() => { if (group?.isConnected) group.ungroupTabs(); });
        for (const tab of fixtures.reverse()) {
          cleanup(() => {
            if (gBrowser.openTabs.includes(tab)) {
              gBrowser.removeTab(tab, { animate: false, skipSessionStore: true });
            }
          });
        }
        if (failures.length) throw new AggregateError(failures, "FENNEVIA_TAB_ORGANIZATION_CLEANUP");
      }
      await until(() => gBrowser.openTabs.length === 1 && gBrowser.selectedTab === original &&
        rows("regular").length === 1 && !rows("pinned").length &&
        !header() && !side(1) && !side(2), "CLEANUP");
      return { group: true, split: true, regularBoundary: true, pinnedBoundary: true, restored: true, healthy: true };
    })();
    `,
    45_000,
  );
  assert.deepEqual(evidence, {
    group: true,
    split: true,
    regularBoundary: true,
    pinnedBoundary: true,
    restored: true,
    healthy: true,
  });
  return evidence;
}
