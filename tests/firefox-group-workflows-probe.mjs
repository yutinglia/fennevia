// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";

// The lifecycle harness supplies one fresh normal window in the marker-owned
// profile. Keep the native tabs, group, input and editor in chrome scope.
export async function runGroupWorkflowsProbe(client) {
  const evidence = await client.execute(
    `
    return (async () => {
      const check = (ok, code) => {
        if (!ok) throw new Error("FENNEVIA_GROUP_WORKFLOWS_" + code);
      };
      const root = document.documentElement;
      const healthy = () => root.hasAttribute("data-fennevia-active") &&
        root.hasAttribute("data-fennevia-healthy") &&
        !root.hasAttribute("data-fennevia-failed") &&
        root.getAttribute("data-fennevia-state") === "active";
      const until = async (test, code) => {
        const deadline = Date.now() + 5000;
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
      const editor = gBrowser.tabGroupMenu;
      const left = document.getElementById("fennevia-shell-left-root");
      const panel = left?.querySelector('[data-fennevia-edge-panel="left"]');
      check(!PrivateBrowsingUtils.isWindowPrivate(window) && healthy() && panel &&
        gBrowser.openTabs.length === 1 && gBrowser.openTabs[0] === original &&
        !original.pinned && !original.group && !original.splitview &&
        editor?.panel?.state === "closed" && !editor.activeGroup, "FIXTURE");
      const rows = () => panel.querySelectorAll('button[data-fennevia-tab][role="tab"]');
      const header = () => panel.querySelector('button[data-fennevia-tab-group][data-fennevia-action="toggle-tab-group"]');
      const action = name => panel.querySelector('[data-fennevia-action="' + name + '"]');
      const preview = () => panel.querySelectorAll('[data-fennevia-action="preview-group-tab"]');
      const receiver = () => left.querySelector("[data-fennevia-tab-drag-receiver]");
      const cleared = () => !receiver() &&
        !left.querySelector('[data-fennevia-group-drop-target="true"], [data-fennevia-drag-active="true"]');
      const reveal = async () => {
        if (left.getAttribute("data-fennevia-visible") !== "true") {
          window.dispatchEvent(new KeyboardEvent("keydown", {
            key: "ArrowLeft", ctrlKey: true, altKey: true, shiftKey: true,
            bubbles: true, cancelable: true,
          }));
        }
        await until(() => Services.focus.activeWindow === window &&
          getComputedStyle(panel).opacity === "1" && !panel.closest("[inert]"), "REVEAL");
      };
      const center = node => {
        const box = node.getBoundingClientRect();
        return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
      };
      const hover = node => {
        const { x, y } = center(node);
        check(node.contains(document.elementFromPoint(x, y)), "HOVER_TARGET");
        window.synthesizeMouseEvent("mousemove", x, y, { buttons: 0 }, { toWindow: true });
      };
      const click = (node, code, context = false) => {
        check(node && !node.disabled, code);
        const { x, y } = center(node);
        check(node.contains(document.elementFromPoint(x, y)), code);
        for (const type of context ? ["contextmenu"] : ["mousedown", "mouseup"]) {
          window.synthesizeMouseEvent(type, x, y, { button: context ? 2 : 0, clickCount: 1 }, { toWindow: true });
        }
      };
      const dragIntoGroup = async source => {
        const transfer = new DataTransfer();
        const origin = center(source);
        const send = (node, type, { x, y }) => node.dispatchEvent(new DragEvent(type, {
          bubbles: true, cancelable: true, view: window, dataTransfer: transfer,
          clientX: x, clientY: y, screenX: window.mozInnerScreenX + x, screenY: window.mozInnerScreenY + y,
        }));
        try {
          send(source, "dragstart", origin);
          await until(receiver, "DRAG_START");
          const target = center(header());
          const hit = document.elementFromPoint(target.x, target.y);
          check(hit === receiver(), "DRAG_TARGET");
          send(hit, "dragover", target);
          await until(() => header()?.getAttribute("data-fennevia-group-drop-target") === "true", "DRAG_OVER");
          send(hit, "drop", target);
        } finally {
          // Even an aborted drag ends at its origin, without detaching a tab.
          send(source, "dragend", origin);
        }
      };

      const fixtures = [];
      const add = () => {
        const tab = gBrowser.addTrustedTab("about:blank", { skipAnimation: true });
        fixtures.push(tab);
        return tab;
      };
      const side = n => panel.querySelector('[data-fennevia-tab-item][data-fennevia-split-position="' + n + '"]');
      const menu = document.getElementById("tabContextMenu");
      const useTabCommand = async (button, id, code) => {
        await reveal();
        click(button, code + "_TARGET", true);
        await until(() => menu.state === "open", code + "_MENU");
        const item = menu.querySelector("#" + id);
        check(item && !item.disabled && !item.hidden && item.getBoundingClientRect().height > 0,
          code + "_AVAILABLE");
        menu.activateItem(item);
        await until(() => menu.state === "closed", code + "_CLOSE");
      };
      let group, split;
      try {
        const first = add(), second = add(), moving = add();
        group = gBrowser.addTabGroup([first, second], {
          label: "Fennevia test", color: "blue", insertBefore: first,
        });
        group.collapsed = true;
        await reveal();
        await until(() => header()?.getAttribute("aria-expanded") === "false" &&
          rows().length === 2 && rows()[0].getAttribute("aria-selected") === "true" &&
          gBrowser.selectedTab === original && gBrowser.openTabs.at(-1) === moving, "COLLAPSED");
        await dragIntoGroup(rows()[1]);
        const intact = () => group.tabs.length === 3 && fixtures.every(tab => tab.group === group) &&
          !original.group && gBrowser.openTabs.length === 4;
        await until(() => cleared() && intact() && group.collapsed && rows().length === 1 &&
          gBrowser.selectedTab === original && header()?.getAttribute("aria-expanded") === "false", "DROP");

        await reveal();
        const show = action("preview-tab-group");
        const stillCollapsed = () => group.collapsed && header()?.getAttribute("aria-expanded") === "false" &&
          gBrowser.selectedTab === original && rows().length === 1;
        const previewOpen = () => stillCollapsed() && show.getAttribute("aria-expanded") === "true" &&
          preview().length === 3;
        const previewClosed = () => stillCollapsed() && show.getAttribute("aria-expanded") === "false" &&
          !preview().length;
        check(show && !show.disabled && previewClosed(), "PREVIEW_CONTROL");
        const input = window.Cc["@mozilla.org/text-input-processor;1"].createInstance(window.Ci.nsITextInputProcessor);
        const key = (key, code, keyCode) => {
          const event = new KeyboardEvent("", { key, code, keyCode });
          input.keydown(event);
          input.keyup(event);
        };
        show.focus({ preventScroll: true });
        check(document.activeElement === show && input.beginInputTransactionForTests(window), "PREVIEW_FOCUS");
        key("Enter", "Enter", 13);
        await until(previewOpen, "PREVIEW_ENTER");
        key("Tab", "Tab", 9);
        await until(() => previewOpen() && document.activeElement === preview()[0], "PREVIEW_TAB");
        key("Escape", "Escape", 27);
        await until(() => previewClosed() && document.activeElement === show &&
          left.getAttribute("data-fennevia-visible") === "true", "PREVIEW_ESCAPE");

        // Move within the left surface, crossing the whole group's boundary.
        hover(rows()[0]);
        hover(show);
        await until(previewOpen, "PREVIEW_HOVER");
        hover(preview()[0]);
        await new Promise(resolve => window.requestAnimationFrame(resolve));
        check(previewOpen(), "PREVIEW_MEMBER_HOVER");
        hover(rows()[0]);
        await until(previewClosed, "PREVIEW_LEAVE");
        click(show, "PREVIEW_TARGET");
        await until(previewOpen, "PREVIEW_OPEN");
        click(preview()[group.tabs.indexOf(moving)], "PREVIEW_MEMBER");
        await until(() => gBrowser.selectedTab === moving && !preview().length && intact(), "PREVIEW_SELECT");

        // Firefox 162 tabgroup-menu.mjs owns input, swatch changes and Escape.
        await reveal();
        click(header(), "EDITOR_TARGET", true);
        const field = editor.panel.querySelector("#tab-group-name");
        await until(() => editor.panel.state === "open" && editor.activeGroup === group &&
          editor.createMode === false && header() && editor.panel.anchorNode === header() &&
          field && document.activeElement === field, "EDITOR_OPEN");
        check(!left.querySelector("[data-fennevia-edge-context-menu]"), "EDITOR_OWNER");
        check(input.beginInputTransactionForTests(window), "KEYBOARD");
        field.select();
        const label = "renamed";
        for (const letter of label) {
          const upper = letter.toUpperCase();
          key(letter, "Key" + upper, upper.charCodeAt(0));
        }
        await until(() => group.label === label && header()?.textContent.includes(label), "EDITOR_NAME");
        const swatch = editor.panel.querySelector("#tab-group-editor-swatch-red");
        check(swatch, "EDITOR_SWATCH");
        swatch.click();
        await until(() => group.color === "red" &&
          header()?.getAttribute("data-fennevia-group-color") === "red", "EDITOR_COLOR");
        field.focus();
        key("Escape", "Escape", 27);
        await until(() => editor.panel.state === "closed" && !editor.activeGroup &&
          group.label === label && group.color === "red" && intact(), "EDITOR_ESCAPE");

        await reveal();
        if (group.collapsed) click(header(), "EXPAND_TARGET");
        await until(() => !group.collapsed && rows().length === 4, "EXPAND");
        gBrowser.selectedTab = first;
        // Tabbrowser.sys.mjs inserts the pair at the first member inside the group.
        split = gBrowser.addTabSplitView([first, second], { insertBefore: first });
        const active = (tab, n) => intact() && split?.group === group &&
          gBrowser.activeSplitView === split && gBrowser.selectedTab === tab &&
          side(n)?.getAttribute("data-fennevia-split-active") === "true" &&
          side(3 - n)?.getAttribute("data-fennevia-split-active") === "false";
        await until(() => active(first, 1), "SPLIT_CREATE");
        click(side(2).querySelector("button[data-fennevia-tab]"), "SPLIT_TARGET");
        await until(() => active(second, 2) && action("unsplit-tab")?.disabled === false, "SPLIT_SELECT");
        await useTabCommand(side(2).querySelector("button[data-fennevia-tab]"),
          "context_reverseSplitView", "REVERSE");
        await until(() => split.tabs[0] === second && split.tabs[1] === first &&
          active(second, 1), "REVERSE_ORDER");
        await reveal();
        click(action("unsplit-tab"), "UNSPLIT_TARGET");
        await until(() => !gBrowser.activeSplitView && !first.splitview && !second.splitview &&
          !side(1) && !side(2) && rows().length === 4 && intact(), "UNSPLIT");

        // The native editor removes the group, retaining every member.
        await reveal();
        click(header(), "UNGROUP_TARGET", true);
        await until(() => editor.panel.state === "open" && editor.activeGroup === group, "UNGROUP_OPEN");
        const ungroup = editor.panel.querySelector("#tabGroupEditor_ungroupTabs");
        check(ungroup && !ungroup.disabled && !ungroup.hidden, "UNGROUP_AVAILABLE");
        ungroup.click();
        await until(() => editor.panel.state === "closed" && fixtures.every(tab => !tab.group) &&
          !header() && rows().length === 4 && gBrowser.openTabs.length === 4, "UNGROUP");

        // With no groups left the stock menu offers a direct create action.
        const activeRow = Array.from(rows()).find(row => row.getAttribute("aria-selected") === "true");
        await useTabCommand(activeRow, "context_moveTabToNewGroup", "CREATE");
        await until(() => editor.panel.state === "open" && editor.createMode &&
          editor.activeGroup && editor.activeGroup === gBrowser.selectedTab.group &&
          field.getBoundingClientRect().width > 0 && header(), "CREATE_EDITOR");
        group = editor.activeGroup;
        editor.panel.querySelector("#tab-group-editor-button-cancel").click();
        await until(() => editor.panel.state === "closed" && !header() &&
          fixtures.every(tab => !tab.group) && gBrowser.openTabs.length === 4, "CREATE_CANCEL");
      } finally {
        const failures = [];
        const cleanup = action => {
          try { action(); } catch (error) { failures.push(error); }
        };
        cleanup(() => { if (menu?.state === "open") menu.hidePopup(); });
        cleanup(() => { if (editor.activeGroup) editor.panel.hidePopup(); });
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
        if (failures.length) throw new AggregateError(failures, "FENNEVIA_GROUP_WORKFLOWS_CLEANUP");
      }
      await until(() => gBrowser.openTabs.length === 1 && gBrowser.selectedTab === original &&
        rows().length === 1 && !header() && !preview().length && !side(1) && !side(2) &&
        editor.panel.state === "closed" && !editor.activeGroup && cleared(), "CLEANUP");
      return { groupDrop: true, preview: true, keyboardPreview: true, hoverPreview: true,
        editor: true, groupedSplit: true, reversed: true, ungrouped: true, createCancelled: true,
        restored: true, healthy: true };
    })();
    `,
    60_000,
  );
  assert.deepEqual(evidence, {
    groupDrop: true,
    preview: true,
    keyboardPreview: true,
    hoverPreview: true,
    editor: true,
    groupedSplit: true,
    reversed: true,
    ungrouped: true,
    createCancelled: true,
    restored: true,
    healthy: true,
  });
  return evidence;
}
