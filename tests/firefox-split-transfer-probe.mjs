// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";

// Marker-owned lifecycle harness only. Keep Firefox objects inside this
// sandbox. Synthetic DOM drags never move the system pointer or detach a tab.
export async function runSplitTransferProbe(client, originalHandle) {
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
          if (!ok) throw new Error("FENNEVIA_SPLIT_TRANSFER_" + code);
        };
        const until = async (test, code) => {
          const deadline = Date.now() + 5000;
          while (!test()) {
            check(Date.now() < deadline, code);
            await new Promise(resolve => window.setTimeout(resolve, 20));
          }
        };
        const healthy = view => {
          const doc = view?.document?.documentElement;
          return doc?.hasAttribute("data-fennevia-active") &&
            doc.hasAttribute("data-fennevia-healthy") && !doc.hasAttribute("data-fennevia-failed") &&
            doc.getAttribute("data-fennevia-state") === "active";
        };
        await until(() => Services.focus.activeWindow !== window &&
          healthy(Services.focus.activeWindow), "SECOND_WINDOW");
        const target = Services.focus.activeWindow;
        const { PrivateBrowsingUtils } = ChromeUtils.importESModule(
          "resource://gre/modules/PrivateBrowsingUtils.sys.mjs"
        );
        const views = [window, target];
        const root = view => view.document.getElementById("fennevia-shell-left-root");
        const rows = view => root(view).querySelectorAll(
          '[data-fennevia-tab-partition="regular"] button[role="tab"]'
        );
        const side = (view, index) => root(view).querySelector(
          '[data-fennevia-tab-item][data-fennevia-split-position="' + index + '"]'
        );
        const receiver = view => root(view).querySelector('[data-fennevia-tab-drag-receiver]');
        const cleared = view => healthy(view) &&
          root(view).querySelector('[data-fennevia-tab-list]')?.getAttribute('data-fennevia-drag-active') === 'false' &&
          !root(view).hasAttribute('data-fennevia-tab-scroll-owned') &&
          !root(view).querySelector('[data-fennevia-tab-drag-receiver], [data-fennevia-tab-scroll-owned], ' +
            '[data-fennevia-external-preview], [data-fennevia-external-drop-slot], [data-fennevia-drop-preview], ' +
            '[data-fennevia-drag-shift], [data-fennevia-dragging="true"]');
        const originals = new Map();
        for (const view of views) {
          const tabs = view.gBrowser;
          const original = tabs.selectedTab;
          check(!PrivateBrowsingUtils.isWindowPrivate(view) && healthy(view) &&
            tabs.openTabs.length === 1 && tabs.openTabs[0] === original &&
            !original.pinned && !original.group && !original.splitview && cleared(view), "FIXTURE");
          originals.set(view, original);
        }

        const reveal = async view => {
          const panel = root(view).querySelector('[data-fennevia-edge-panel="left"]');
          if (view.getComputedStyle(panel).opacity !== "1") {
            view.dispatchEvent(new view.KeyboardEvent("keydown", {
              key: "ArrowLeft", ctrlKey: true, altKey: true, shiftKey: true,
              cancelable: true, bubbles: true,
            }));
          }
          await until(() => view.getComputedStyle(panel).opacity === "1", "REVEAL");
        };
        const point = node => {
          const rect = node.getBoundingClientRect();
          return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
        };
        const select = async (view, tab, code) => {
          await reveal(view);
          const button = rows(view)[view.gBrowser.openTabs.indexOf(tab)];
          check(button, code + "_ROW");
          const { x, y } = point(button);
          const hit = view.document.elementFromPoint(x, y);
          check(button.contains(hit), code + "_BLOCKED");
          hit.click();
          await until(() => view.gBrowser.selectedTab === tab &&
            button.getAttribute("aria-selected") === "true", code + "_SELECT");
        };
        let drag;
        const send = (node, type, { x, y }) => {
          const view = node.ownerDocument.defaultView;
          node.dispatchEvent(new view.DragEvent(type, {
            view, bubbles: true, cancelable: true, dataTransfer: drag.transfer,
            clientX: x, clientY: y, screenX: view.mozInnerScreenX + x, screenY: view.mozInnerScreenY + y,
          }));
        };
        const begin = async () => {
          await reveal(window);
          await reveal(target);
          const button = side(window, 2).querySelector('button[role="tab"]');
          drag = { button, origin: point(button), transfer: new window.DataTransfer() };
          send(button, "dragstart", drag.origin);
          await until(() => receiver(window), "START");
          const anchor = rows(target)[0];
          const before = point(anchor);
          before.y = anchor.getBoundingClientRect().top + 2;
          send(anchor, "dragenter", before);
          await until(() => receiver(target), "RECEIVER");
          const hit = target.document.elementFromPoint(before.x, before.y);
          check(hit === receiver(target), "RECEIVER_HIT");
          send(hit, "dragover", before);
          await until(() => root(target).querySelector('[data-fennevia-external-preview]'), "PREVIEW");
          return before;
        };
        const finish = () => {
          if (!drag) return;
          // A cancelled pass ends exactly at the origin, without a detach.
          try { send(drag.button, "dragend", drag.origin); } finally { drag = null; }
        };

        const fixtures = new Set();
        const add = () => {
          const tab = gBrowser.addTrustedTab("about:blank", { skipAnimation: true });
          fixtures.add(tab);
          return tab;
        };
        const destination = target.gBrowser;
        let contexts = [];
        try {
          const spare = add();
          const first = add();
          const second = add();
          gBrowser.selectedTab = first;
          const split = gBrowser.addTabSplitView([first, second]);
          await until(() => gBrowser.activeSplitView === split && rows(window).length === 4 &&
            side(window, 1) && side(window, 2) && rows(target).length === 1, "PAIR");
          await select(window, second, "SECOND");
          contexts = [first, second].map(tab => tab.linkedBrowser.browsingContext);
          check(contexts.every(Boolean) && contexts[0] !== contexts[1], "DISTINCT");
          await begin();
          finish();
          await until(() => views.every(cleared), "CANCEL_CLEANUP");
          check(gBrowser.activeSplitView === split && split.tabs[0] === first &&
            split.tabs[1] === second && gBrowser.selectedTab === second &&
            gBrowser.openTabs.length === 4 && destination.openTabs.length === 1, "CANCEL_PAIR");

          const before = await begin();
          send(receiver(target), "drop", before);
          finish();
          await until(() => views.every(cleared) && gBrowser.openTabs.length === 2 &&
            destination.openTabs.length === 3 && rows(window).length === 2 &&
            rows(target).length === 3 && !side(window, 1) && !side(window, 2), "TRANSFER");
          const [left, right, original] = destination.openTabs;
          const pair = left.splitview;
          check(pair && pair === right.splitview && pair.tabs.length === 2 &&
            pair.tabs[0] === left && pair.tabs[1] === right && original === originals.get(target) &&
            left.linkedBrowser.browsingContext === contexts[0] &&
            right.linkedBrowser.browsingContext === contexts[1], "PAIR_ORDER");
          await until(() => destination.activeSplitView === pair && destination.selectedTab === right &&
            side(target, 2)?.getAttribute("data-fennevia-split-active") === "true", "ACTIVE_TRANSFER");
          await select(window, originals.get(window), "SOURCE_ORIGINAL");
          await select(window, spare, "SOURCE_SPARE");
          await select(target, original, "TARGET_ORIGINAL");
          for (const [index, tab] of [[1, left], [2, right]]) {
            await select(target, tab, "TARGET_SIDE_" + index);
            await until(() => destination.activeSplitView === pair &&
              side(target, index)?.getAttribute("data-fennevia-split-active") === "true" &&
              side(target, 3 - index)?.getAttribute("data-fennevia-split-active") === "false",
              "ACTIVE_SIDE_" + index);
          }
        } finally {
          let failed = false;
          const cleanup = action => {
            try { action(); } catch { failed = true; }
          };
          cleanup(finish);
          for (const [view, original] of originals) {
            const tabs = view.gBrowser;
            cleanup(() => { if (tabs.openTabs.includes(original)) tabs.selectedTab = original; });
            const owned = tabs.openTabs.filter(tab => fixtures.has(tab) ||
              (tab !== original && contexts.includes(tab.linkedBrowser?.browsingContext)));
            for (const tab of owned) {
              cleanup(() => {
                const pair = tab.splitview;
                if (pair && pair.tabs.every(member => owned.includes(member))) pair.unsplitTabs();
              });
              cleanup(() => {
                if (tabs.openTabs.includes(tab)) {
                  tabs.removeTab(tab, { animate: false, skipSessionStore: true });
                }
              });
            }
          }
          check(!failed, "CLEANUP");
        }
        await until(() => views.every(view => cleared(view) && view.gBrowser.openTabs.length === 1 &&
          view.gBrowser.selectedTab === originals.get(view) && rows(view).length === 1 &&
          !side(view, 1) && !side(view, 2)), "RESTORE");
        return { cancelled: true, transferred: true, pairOrder: true, activeSide: true, sourceUsable: true,
          targetUsable: true, restored: true };
      })();
      `,
      45_000,
    );
    assert.deepEqual(evidence, {
      cancelled: true,
      transferred: true,
      pairOrder: true,
      activeSide: true,
      sourceUsable: true,
      targetUsable: true,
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
