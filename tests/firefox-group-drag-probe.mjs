// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";

// The lifecycle harness owns the profile and both normal windows. Native tab
// objects and browsing contexts stay in the chrome sandbox for identity checks.
export async function runGroupDragProbe(client, originalHandle) {
  const created = await client.request("WebDriver:NewWindow", {
    focus: true,
    private: false,
    type: "window",
  });
  const other = created.value ?? created;
  assert.equal(other.type, "window");
  assert.notEqual(other.handle, originalHandle);
  try {
    const evidence = await client.execute(
      `
      return (async () => {
        const check = (ok, code) => {
          if (!ok) throw new Error("FENNEVIA_GROUP_DRAG_" + code);
        };
        const wait = ms => new Promise(resolve => window.setTimeout(resolve, ms));
        const until = async (ready, code) => {
          const deadline = Date.now() + 5000;
          while (!ready()) {
            check(Date.now() < deadline, code);
            await wait(20);
          }
        };
        const healthy = view => {
          const doc = view?.document?.documentElement;
          return doc?.hasAttribute("data-fennevia-active") && doc.hasAttribute("data-fennevia-healthy") &&
            !doc.hasAttribute("data-fennevia-failed") && doc.getAttribute("data-fennevia-state") === "active";
        };
        await until(() => Services.focus.activeWindow !== window &&
          healthy(Services.focus.activeWindow), "SECOND_WINDOW");
        // Start in the newly focused window so Firefox can focus its create panel.
        const source = Services.focus.activeWindow;
        const views = [source, window];
        const tabs = source.gBrowser;
        const original = tabs.selectedTab;
        const destination = gBrowser.selectedTab;
        const editor = tabs.tabGroupMenu;
        const { PrivateBrowsingUtils } = ChromeUtils.importESModule(
          "resource://gre/modules/PrivateBrowsingUtils.sys.mjs"
        );
        const root = view => view.document.getElementById("fennevia-shell-left-root");
        const rows = view => root(view).querySelectorAll(
          '[data-fennevia-tab-partition="regular"] button[role="tab"]'
        );
        const row = (view, tab) => rows(view)[view.gBrowser.openTabs.indexOf(tab)];
        const header = view => root(view).querySelector("button[data-fennevia-tab-group]");
        const receiver = view => root(view).querySelector("[data-fennevia-tab-drag-receiver]");
        const clean = view => healthy(view) &&
          root(view).querySelector("[data-fennevia-tab-list]")?.getAttribute("data-fennevia-drag-active") === "false" &&
          !root(view).hasAttribute("data-fennevia-tab-scroll-owned") &&
          !root(view).querySelector('[data-fennevia-tab-drag-receiver], [data-fennevia-external-preview], ' +
            '[data-fennevia-drag-collapsed], [data-fennevia-drag-stack], [data-fennevia-create-group="true"], ' +
            '[data-fennevia-group-drop-target="true"], [data-fennevia-drop-preview], [data-fennevia-drag-shift]');
        const ordered = (actual, expected) => actual.length === expected.length &&
          expected.every((tab, i) => actual[i] === tab);
        for (const view of views) {
          const browser = view.gBrowser;
          const tab = browser.selectedTab;
          check(!PrivateBrowsingUtils.isWindowPrivate(view) && clean(view) &&
            ordered(browser.openTabs, [tab]) && !tab.pinned && !tab.group && !tab.splitview &&
            browser.tabGroupMenu?.panel?.state === "closed" && !browser.tabGroupMenu.activeGroup, "FIXTURE");
        }
        const reveal = async view => {
          const panel = root(view).querySelector('[data-fennevia-edge-panel="left"]');
          if (root(view).getAttribute("data-fennevia-visible") !== "true") {
            view.dispatchEvent(new view.KeyboardEvent("keydown", {
              key: "ArrowLeft", ctrlKey: true, altKey: true, shiftKey: true,
              bubbles: true, cancelable: true,
            }));
          }
          await until(() => view.getComputedStyle(panel).opacity === "1" && !panel.closest("[inert]"), "REVEAL");
        };
        const point = (node, edge) => {
          check(node?.isConnected, "MISSING_ROW");
          const box = node.getBoundingClientRect();
          check(box.width > 0 && box.height > 0, "GEOMETRY");
          const y = edge === "before" ? box.top + 2 :
            edge === "after" ? box.bottom - 2 : box.top + box.height / 2;
          return { x: box.left + box.width / 2, y };
        };
        const select = async (view, tab, code) => {
          await reveal(view);
          const button = row(view, tab);
          const { x, y } = point(button);
          const hit = view.document.elementFromPoint(x, y);
          check(button.contains(hit), code + "_BLOCKED");
          hit.click();
          await until(() => view.gBrowser.selectedTab === tab &&
            button.getAttribute("aria-selected") === "true", code + "_SELECT");
        };
        const drag = async (button, anchor, edge, code, ungroupOnPreview = null) => {
          check(button && anchor, code + "_ROWS");
          const target = anchor.ownerDocument.defaultView;
          await reveal(source);
          if (target !== source) await reveal(target);
          check(button.draggable && !button.disabled, code + "_HANDLE");
          const origin = point(button);
          const transfer = new source.DataTransfer();
          const send = (node, type, { x, y }) => {
            const view = node.ownerDocument.defaultView;
            node.dispatchEvent(new view.DragEvent(type, {
              view, bubbles: true, cancelable: true, dataTransfer: transfer,
              clientX: x, clientY: y, screenX: view.mozInnerScreenX + x, screenY: view.mozInnerScreenY + y,
            }));
          };
          try {
            send(button, "dragstart", origin);
            await until(() => receiver(source), code + "_START");
            // Drag start can collapse the other moving rows. Aim after the reflow.
            const over = point(anchor, edge);
            if (target !== source) send(anchor, "dragenter", over);
            await until(() => receiver(target), code + "_RECEIVER");
            const hit = target.document.elementFromPoint(over.x, over.y);
            check(hit === receiver(target), code + "_HIT");
            send(hit, "dragover", over);
            if (edge === "create") {
              const item = anchor.closest("[data-fennevia-tab-item]");
              // Keep the pointer stationary across Firefox's group creation delay.
              const deadline = Date.now() + 4000;
              while (item.getAttribute("data-fennevia-create-group") !== "true") {
                check(Date.now() < deadline && healthy(source) && receiver(source) === hit, "CREATE_HOVER");
                await wait(60);
                send(hit, "dragover", over);
              }
              const cue = source.getComputedStyle(item);
              check(cue.visibility === "visible" && cue.outlineStyle === "solid" &&
                parseFloat(cue.outlineWidth) > 0 && parseFloat(cue.outlineOffset) >= 0 &&
                !root(source).querySelector(".fennevia-tab-strip__drop-indicator"), "CREATE_CUE");
              check(!header(source) && editor.panel.state === "closed", "CREATE_BEFORE_DROP");
            } else if (edge === "join") {
              await until(() => header(source)?.getAttribute("data-fennevia-group-drop-target") === "true",
                "JOIN_HOVER");
            } else if (target !== source) {
              await until(() => root(target).querySelector("[data-fennevia-external-preview]"), code + "_PREVIEW");
            }
            if (ungroupOnPreview) {
              // Removing the source header can lose all terminal drag events.
              check(target !== source && views.every(receiver), code + "_ACTIVE");
              ungroupOnPreview.ungroupTabs();
            } else {
              send(hit, "drop", over);
            }
          } finally {
            // A failed or cancelled gesture must never detach a tab.
            if (!ungroupOnPreview) send(button, "dragend", origin);
          }
          await until(() => views.every(clean), code + "_CLEAR");
        };

        const fixtures = new Set();
        const add = () => {
          const tab = tabs.addTrustedTab("about:blank", { skipAnimation: true });
          fixtures.add(tab);
          return tab;
        };
        let contexts = [];
        let completed = false;
        try {
          const y = add(), x = add();
          await until(() => ordered(tabs.openTabs, [original, y, x]) && rows(source).length === 3, "ROWS");
          await drag(row(source, x), row(source, y), "create", "CREATE");
          await until(() => editor.panel.state === "open" && editor.createMode === true &&
            editor.activeGroup && editor.activeGroup === y.group && x.group === y.group &&
            ordered(y.group.tabs, [y, x]) && !original.group && header(source), "CREATE_PANEL");
          // Firefox 162 tabgroup-menu.mjs cancels creation and ungroups on popuphidden.
          const cancel = editor.panel.querySelector("#tab-group-editor-button-cancel");
          check(cancel && !cancel.disabled && cancel.getBoundingClientRect().width > 0, "CANCEL_BUTTON");
          cancel.click();
          await until(() => editor.panel.state === "closed" && !editor.activeGroup &&
            !x.group && !y.group && !header(source) && ordered(tabs.openTabs, [original, y, x]), "CANCEL");

          const first = add(), second = add();
          const split = tabs.addTabSplitView([first, second]);
          const group = tabs.addTabGroup([split], { label: "Fennevia test", color: "blue", insertBefore: y });
          const members = [first, second, y, x];
          const intact = () => ordered(group.tabs, members) && members.every(tab => tab.group === group) &&
            split.group === group && ordered(split.tabs, [first, second]) && !original.group;
          await until(() => ordered(tabs.openTabs, [original, ...members]) &&
            header(source)?.draggable && rows(source).length === 5, "GROUP");
          tabs.selectedTab = x;
          await until(() => row(source, x)?.getAttribute("aria-selected") === "true", "SELECT_X");
          tabs.addToMultiSelectedTabs(y);
          await until(() => tabs.selectedTabs.length === 2 && [x, y].every(tab =>
            tabs.selectedTabs.includes(tab) && row(source, tab).closest("[data-fennevia-tab-item]")
              .getAttribute("data-fennevia-multiselected") === "true"), "MULTI");
          await drag(row(source, x), header(source), "join", "JOIN");
          await until(() => intact() && ordered(tabs.openTabs, [original, ...members]) &&
            editor.panel.state === "closed", "JOIN_MEMBERS");
          tabs.clearMultiSelectedTabs();
          tabs.selectedTab = original;
          await until(() => !root(source).querySelector('[data-fennevia-multiselected="true"]') &&
            row(source, original).getAttribute("aria-selected") === "true", "MULTI_CLEAR");

          await drag(header(source), row(source, original), "before", "BEFORE");
          await until(() => intact() && ordered(tabs.openTabs, [...members, original]) &&
            rows(source)[4]?.getAttribute("aria-selected") === "true", "BEFORE_ORDER");
          await drag(header(source), row(source, original), "after", "AFTER");
          await until(() => intact() && ordered(tabs.openTabs, [original, ...members]) &&
            rows(source)[0]?.getAttribute("aria-selected") === "true", "AFTER_ORDER");

          contexts = members.map(tab => tab.linkedBrowser.browsingContext);
          check(contexts.every(Boolean) && new Set(contexts).size === members.length, "CONTEXTS");
          await drag(header(source), rows(window)[0], "before", "TRANSFER");
          await until(() => ordered(tabs.openTabs, [original]) && !header(source) && rows(source).length === 1 &&
            gBrowser.openTabs.length === 5 && header(window) && rows(window).length === 5, "TRANSFER_ROWS");
          const [a, b, c, d, last] = gBrowser.openTabs;
          const adopted = a.group;
          const moved = [a, b, c, d];
          const pair = a.splitview;
          check(last === destination && !last.group && adopted && adopted.label === "Fennevia test" &&
            adopted.color === "blue" && ordered(adopted.tabs, moved) && moved.every((tab, i) =>
              tab.group === adopted && tab.linkedBrowser.browsingContext === contexts[i]) &&
            pair && pair.group === adopted && b.splitview === pair && ordered(pair.tabs, [a, b]),
            "TRANSFER_ORDER");
          // Firefox chooses the initial selection. Both panes and ordinary rows must remain usable.
          await select(window, d, "ORDINARY");
          await select(window, a, "LEFT");
          await select(window, b, "RIGHT");
          check(gBrowser.activeSplitView === pair, "ACTIVE_PAIR");
          const spare = add();
          await until(() => rows(source).length === 2, "SPARE");
          await select(source, spare, "SOURCE");
          await select(source, original, "SOURCE_ORIGINAL");

          const peer = add();
          const temporary = tabs.addTabGroup([spare, peer], { label: "Fennevia temporary", color: "red" });
          await until(() => header(source)?.draggable && ordered(temporary.tabs, [spare, peer]) &&
            rows(source).length === 3, "UNGROUP_FIXTURE");
          await drag(header(source), header(window), "before", "UNGROUP", temporary);
          await until(() => !header(source) && !spare.group && !peer.group &&
            ordered(tabs.openTabs, [original, spare, peer]) && ordered(gBrowser.openTabs, [...moved, destination]) &&
            ordered(adopted.tabs, moved) && ordered(pair.tabs, [a, b]), "UNGROUP_RETAINED");
          await select(source, spare, "UNGROUP_SOURCE");
          await select(window, c, "UNGROUP_TARGET");
          completed = true;
        } finally {
          let failed = false;
          const cleanup = action => {
            try { action(); } catch { failed = true; }
          };
          cleanup(() => {
            if (editor.activeGroup?.tabs.every(tab => fixtures.has(tab))) editor.close(false);
          });
          for (const view of views) {
            const browser = view.gBrowser;
            const keep = view === source ? original : destination;
            const owned = browser.openTabs.filter(tab => tab !== keep &&
              (fixtures.has(tab) || contexts.includes(tab.linkedBrowser?.browsingContext)));
            cleanup(() => browser.clearMultiSelectedTabs());
            cleanup(() => { if (browser.openTabs.includes(keep)) browser.selectedTab = keep; });
            // ungroupSplitView requires a live first pane. Move the pair
            // out of the group before dissolving its wrapper.
            for (const key of ["group", "splitview"]) {
              for (const container of new Set(owned.map(tab => tab[key]))) {
                if (container && container.tabs.every(tab => owned.includes(tab))) {
                  cleanup(() => key === "splitview" ? container.unsplitTabs() : container.ungroupTabs());
                }
              }
            }
            for (const tab of owned) {
              cleanup(() => {
                if (browser.openTabs.includes(tab)) browser.removeTab(tab, { animate: false, skipSessionStore: true });
              });
            }
          }
          if (completed) check(!failed, "CLEANUP");
        }
        await until(() => views.every(view => clean(view) && !header(view) && rows(view).length === 1 &&
          ordered(view.gBrowser.openTabs, [view === source ? original : destination]) &&
          view.gBrowser.tabGroupMenu.panel.state === "closed" && !view.gBrowser.tabGroupMenu.activeGroup),
          "RESTORE");
        return { created: true, cancelled: true, multiJoined: true, reordered: true, transferred: true,
          splitPreserved: true, sourceUsable: true, targetUsable: true, ungroupCleared: true, restored: true };
      })();
      `,
      60_000,
    );
    assert.deepEqual(evidence, {
      created: true,
      cancelled: true,
      multiJoined: true,
      reordered: true,
      transferred: true,
      splitPreserved: true,
      sourceUsable: true,
      targetUsable: true,
      ungroupCleared: true,
      restored: true,
    });
    return evidence;
  } finally {
    try {
      await client.request("WebDriver:SwitchToWindow", {
        handle: other.handle,
      });
      await client.request("WebDriver:CloseWindow");
    } finally {
      await client.request("WebDriver:SwitchToWindow", {
        handle: originalHandle,
      });
      await client.request("Marionette:SetContext", { value: "chrome" });
    }
  }
}
