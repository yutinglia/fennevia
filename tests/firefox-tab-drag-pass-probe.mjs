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
          return { preview: true, cleared: true, selection: true, reordered: true };
        } finally {
          try {
            finish();
          } finally {
            if (tabs.openTabs.includes(added)) tabs.removeTab(added, { animate: false });
          }
        }
      })();
    `);
    assert.deepEqual(evidence, {
      preview: true,
      cleared: true,
      selection: true,
      reordered: true,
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
