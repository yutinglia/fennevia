// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";

// Two real browser windows in the marker-owned pair. DOM drag events reproduce
// a missed target exit without creating an OS drag or detaching a real tab.
export async function runTabDragPassProbe(client, originalHandle) {
  const created = await client.request("WebDriver:NewWindow", {
    focus: true,
    private: false,
    type: "window",
  });
  const other = created.value ?? created;
  assert.equal(other.type, "window");
  try {
    const evidence = await client.execute(`
      return (async () => {
        const wait = ms => new Promise(resolve => window.setTimeout(resolve, ms));
        const check = (ok, code) => { if (!ok) throw new Error(code); };
        const until = async (test, code) => {
          const deadline = Date.now() + 3000;
          while (!test()) {
            check(Date.now() < deadline, code);
            await wait(20);
          }
        };
        const root = view => view.document.getElementById('fennevia-shell-left-root');
        const rows = view => root(view)?.querySelectorAll('[data-fennevia-tab-partition="regular"] button[role="tab"]');
        const receiver = view => root(view).querySelector('[data-fennevia-tab-drag-receiver]');
        const cleared = view => {
          const panel = root(view);
          return panel?.querySelector('[data-fennevia-tab-list]')?.getAttribute('data-fennevia-drag-active') === 'false' &&
            !panel.hasAttribute('data-fennevia-tab-scroll-owned') &&
            !panel.querySelector('[data-fennevia-tab-drag-receiver], [data-fennevia-tab-scroll-owned], ' +
              '[data-fennevia-external-preview], [data-fennevia-external-drop-slot], [data-fennevia-drop-preview]');
        };
        const reveal = async view => {
          const panel = root(view).querySelector('[data-fennevia-edge-panel]');
          if (view.getComputedStyle(panel).opacity !== '1') {
            view.dispatchEvent(new view.KeyboardEvent('keydown', {
              bubbles: true, cancelable: true, altKey: true, ctrlKey: true,
              shiftKey: true, key: 'ArrowLeft',
            }));
          }
          await until(() => view.getComputedStyle(panel).opacity === '1', 'FENNEVIA_TAB_PASS_PANEL');
        };
        await until(() => Services.focus.activeWindow && Services.focus.activeWindow !== window &&
          Services.focus.activeWindow.document.documentElement.hasAttribute('data-fennevia-active'),
          'FENNEVIA_TAB_PASS_SECOND_WINDOW');
        const target = Services.focus.activeWindow;
        const tabs = target.gBrowser;
        const original = tabs.selectedTab;
        const sourceCount = gBrowser.openTabs.length;
        const added = tabs.addTrustedTab('about:blank', { skipAnimation: true });
        const fixtures = [added];
        let group, split;
        const point = button => {
          const rect = button.getBoundingClientRect();
          return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
        };
        let transfer, source, origin;
        const send = (node, type, { x, y }, relatedTarget = null) => {
          const view = node.ownerDocument.defaultView;
          node.dispatchEvent(new view.DragEvent(type, {
            bubbles: true, cancelable: true, view, relatedTarget, dataTransfer: transfer,
            clientX: x, clientY: y, screenX: view.mozInnerScreenX + x, screenY: view.mozInnerScreenY + y,
          }));
        };
        const begin = async (view, button) => {
          transfer = new view.DataTransfer();
          source = button;
          origin = point(button);
          send(source, 'dragstart', origin);
          await until(() => receiver(view), 'FENNEVIA_TAB_PASS_START');
        };
        const finish = () => {
          // End back at the source so Firefox gets no detach request.
          if (source) send(source, 'dragend', origin);
          source = transfer = null;
        };
        const cancelMultiSplitDrag = async () => {
          const [a, b, x] = fixtures.slice(1);
          const code = 'FENNEVIA_TAB_PASS_MULTI_SPLIT';
          const order = Array.from(tabs.openTabs);
          const button = tab => rows(target)[order.indexOf(tab)];
          const item = tab => button(tab).closest('[data-fennevia-tab-item]');
          await reveal(target);
          tabs.selectedTab = x;
          await until(() => item(x).getAttribute('data-fennevia-selected') === 'true', code + '_SOURCE');
          try {
            // Ask Firefox to add B. It may select its partner A as well.
            // Either way both panes must move with the ordinary handle X.
            tabs.addToMultiSelectedTabs(b);
            await until(() => [b, x].every(tab => tabs.selectedTabs.includes(tab) &&
              item(tab).getAttribute('data-fennevia-multiselected') === 'true'), code + '_SELECT');
            const selected = Array.from(tabs.selectedTabs);
            check(selected.every(tab => tab === a || tab === b || tab === x), code + '_FIXTURE');
            await begin(target, button(x));
            send(receiver(target), 'dragover', point(rows(target)[0]));
            await until(() => item(x).hasAttribute('data-fennevia-drag-stack') &&
              item(x).getBoundingClientRect().height > 0 &&
              [a, b].every(tab => item(tab).hasAttribute('data-fennevia-drag-collapsed') &&
                item(tab).getBoundingClientRect().height === 0), code + '_COLLAPSE');
            finish();
            await until(() => cleared(target) &&
              !root(target).querySelector('[data-fennevia-drag-collapsed], [data-fennevia-drag-stack]') &&
              [a, b, x].every(tab => item(tab).getBoundingClientRect().height > 0), code + '_RESTORE');
            check(target.document.documentElement.hasAttribute('data-fennevia-healthy') &&
              tabs.selectedTab === x && tabs.selectedTabs.length === selected.length &&
              selected.every(tab => tabs.selectedTabs.includes(tab)) &&
              tabs.openTabs.length === order.length && order.every((tab, i) => tabs.openTabs[i] === tab) &&
              split.tabs[0] === a && split.tabs[1] === b, code + '_CANCEL');
          } finally {
            finish();
            tabs.clearMultiSelectedTabs();
          }
        };
        const previewGroup = async collapsed => {
          const code = collapsed ? 'FENNEVIA_TAB_PASS_FOLDED' : 'FENNEVIA_TAB_PASS_EXPANDED';
          group.collapsed = collapsed;
          await reveal(window);
          await reveal(target);
          const list = root(target).querySelector('[data-fennevia-tab-list]');
          const header = () => list.querySelector('[data-fennevia-tab-group]');
          const members = () => list.querySelectorAll('[data-fennevia-tab-item][data-fennevia-group-color]');
          await until(() => header()?.getAttribute('aria-expanded') === String(!collapsed) &&
            members().length === (collapsed ? 0 : 2), code + '_ROWS');
          const relativeTop = element =>
            element.getBoundingClientRect().top - list.getBoundingClientRect().top;
          const initialTop = relativeTop(header());
          const before = point(header());
          before.y = header().getBoundingClientRect().top + 2;
          await begin(window, rows(window)[0]);
          send(header(), 'dragenter', before);
          await until(() => receiver(target), code + '_RECEIVER');
          const hit = target.document.elementFromPoint(before.x, before.y);
          check(hit === receiver(target), code + '_HIT');
          send(hit, 'dragover', before);
          // Check painted positions after transitions, not just drop indices.
          await until(() => {
            const preview = list.querySelector('[data-fennevia-external-preview]');
            const title = header().getBoundingClientRect();
            const ghost = preview?.getBoundingClientRect();
            return ghost?.height > 0 && title.height > 0 &&
              Math.abs(relativeTop(preview) - initialTop) <= 1 &&
              ghost.bottom <= title.top &&
              (collapsed || title.bottom <= members()[0].getBoundingClientRect().top);
          }, code + '_OVERLAP');
          finish();
          await until(() => cleared(window) && cleared(target) &&
            Math.abs(relativeTop(header()) - initialTop) <= 1, code + '_CLEANUP');
          check(gBrowser.openTabs.length === sourceCount && tabs.selectedTab === added &&
            tabs.openTabs.length === fixtures.length + 1 && group.tabs.length === 2 &&
            group.collapsed === collapsed, code + '_UNEXPECTED_MOVE');
        };
        try {
          await until(() => rows(target)?.length === 2, 'FENNEVIA_TAB_PASS_FIXTURES');
          await reveal(window);
          await begin(window, rows(window)[0]);
          const content = target.document.documentElement;
          send(content, 'dragenter', { x: 400, y: 300 });
          send(content, 'dragover', { x: 400, y: 300 });
          await until(() => receiver(target) && root(target).querySelector('[data-fennevia-external-preview]'),
            'FENNEVIA_TAB_PASS_PREVIEW');
          // A transition between descendants is not a true window exit.
          send(content, 'dragleave', { x: 400, y: 300 }, receiver(target));
          await wait(30);
          check(receiver(target) && root(target).querySelector('[data-fennevia-external-preview]'),
            'FENNEVIA_TAB_PASS_PREMATURE_CLEANUP');
          // The target gets neither a drop nor a terminal leave or dragend.
          finish();
          await until(() => cleared(window), 'FENNEVIA_TAB_PASS_SOURCE_NOT_CLEARED');
          await until(() => cleared(target), 'FENNEVIA_TAB_PASS_TARGET_STUCK');
          check(gBrowser.openTabs.length === sourceCount && tabs.openTabs.length === 2 &&
            tabs.openTabs[0] === original && tabs.openTabs[1] === added && tabs.selectedTab === original,
            'FENNEVIA_TAB_PASS_UNEXPECTED_MOVE');
          // Closing the source tab can remove the drag handle before either
          // window sees dragend. The target must still accept the next click.
          const closing = gBrowser.addTrustedTab('about:blank', { skipAnimation: true });
          try {
            await until(() => rows(window)?.length === sourceCount + 1, 'FENNEVIA_TAB_PASS_CLOSE_FIXTURE');
            await reveal(window);
            await begin(window, rows(window)[gBrowser.openTabs.indexOf(closing)]);
            send(content, 'dragover', { x: 400, y: 300 });
            await until(() => receiver(target), 'FENNEVIA_TAB_PASS_CLOSE_PREVIEW');
            gBrowser.removeTab(closing, { animate: false, skipSessionStore: true });
            source = transfer = null;
            await until(() => cleared(window) && cleared(target), 'FENNEVIA_TAB_PASS_CLOSE_STUCK');
          } finally {
            if (gBrowser.openTabs.includes(closing)) {
              gBrowser.removeTab(closing, { animate: false, skipSessionStore: true });
            }
          }
          await reveal(target);
          const [first, second] = rows(target);
          const { x, y } = point(second);
          const hit = target.document.elementFromPoint(x, y);
          check(second.contains(hit), 'FENNEVIA_TAB_PASS_CLICK_BLOCKED');
          hit.click();
          await until(() => tabs.selectedTab === added, 'FENNEVIA_TAB_PASS_SELECTION');
          const before = point(first);
          await begin(target, second);
          before.y = first.getBoundingClientRect().top + 2;
          const drop = target.document.elementFromPoint(before.x, before.y);
          check(drop === receiver(target), 'FENNEVIA_TAB_PASS_DRAG_BLOCKED');
          send(drop, 'dragover', before);
          send(drop, 'drop', before);
          finish();
          await until(() => tabs.openTabs[0] === added && tabs.openTabs[1] === original && cleared(target),
            'FENNEVIA_TAB_PASS_REORDER');
          // Keep the selected tab outside the group. A trailing row keeps its
          // header away from the partition's bottom append target.
          for (let i = 0; i < 3; i++) {
            fixtures.push(tabs.addTrustedTab('about:blank', { skipAnimation: true }));
          }
          // Firefox moves the complete split even when dragging its second pane.
          split = tabs.addTabSplitView([fixtures[1], fixtures[2]]);
          await until(() => rows(target).length === 5 &&
            root(target).querySelector('[data-fennevia-split-position="2"]'), 'FENNEVIA_TAB_PASS_PAIR');
          const dragTo = async (sourceIndex, anchorIndex, atBottom) => {
            const anchor = rows(target)[anchorIndex];
            // Starting a drag hides the partner row. Aim at the new painted position.
            await begin(target, rows(target)[sourceIndex]);
            const dest = point(anchor);
            const rect = anchor.getBoundingClientRect();
            dest.y = atBottom ? rect.bottom - 2 : rect.top + 2;
            send(receiver(target), 'dragover', dest);
            send(receiver(target), 'drop', dest);
            finish();
            await until(() => {
              check(target.document.documentElement.hasAttribute('data-fennevia-healthy'),
                'FENNEVIA_TAB_PASS_SPLIT_HEALTH');
              return cleared(target);
            }, 'FENNEVIA_TAB_PASS_SPLIT_CLEANUP');
            check(target.document.documentElement.hasAttribute('data-fennevia-healthy') &&
              split.tabs[0] === fixtures[1] && split.tabs[1] === fixtures[2], 'FENNEVIA_TAB_PASS_SPLIT_INTACT');
          };
          await dragTo(3, 1, false);
          await until(() => tabs.openTabs[1] === fixtures[1] && tabs.openTabs[3] === original,
            'FENNEVIA_TAB_PASS_MOVE_SPLIT');
          // A landing point between the panes must resolve outside the pair.
          await dragTo(3, 1, true);
          await until(() => tabs.openTabs[1] === original && tabs.openTabs[3] === fixtures[2],
            'FENNEVIA_TAB_PASS_BEFORE_SPLIT');
          await dragTo(1, 2, true);
          await until(() => tabs.openTabs[1] === fixtures[1] && tabs.openTabs[3] === original,
            'FENNEVIA_TAB_PASS_AFTER_SPLIT');
          await dragTo(1, 3, true);
          await until(() => tabs.openTabs[1] === original && tabs.openTabs[3] === fixtures[2],
            'FENNEVIA_TAB_PASS_RESTORE_SPLIT');
          await cancelMultiSplitDrag();
          split.unsplitTabs();
          tabs.selectedTab = added;
          group = tabs.addTabGroup([fixtures[1], fixtures[2]], { label: 'Fennevia test', color: 'blue' });
          await previewGroup(true);
          await previewGroup(false);
          return { preview: true, cleared: true, sourceClosed: true, selection: true, reordered: true,
            splitReordered: true, multiSplitCancelled: true, foldedGroupPreview: true, expandedGroupPreview: true };
        } finally {
          try {
            finish();
          } finally {
            try {
              if (split?.isConnected) split.unsplitTabs();
              if (group?.isConnected) group.ungroupTabs();
            } finally {
              for (const tab of fixtures.reverse()) {
                if (tabs.openTabs.includes(tab)) {
                  tabs.removeTab(tab, { animate: false, skipSessionStore: true });
                }
              }
            }
          }
        }
      })();
    `);
    assert.deepEqual(evidence, {
      preview: true,
      cleared: true,
      sourceClosed: true,
      selection: true,
      reordered: true,
      splitReordered: true,
      multiSplitCancelled: true,
      foldedGroupPreview: true,
      expandedGroupPreview: true,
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
