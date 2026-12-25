// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";

// Marker-owned lifecycle harness only. Synthetic keydowns drive the Fennevia
// input. Firefox itself must choose, load and focus the destination.
export async function runNavigationKeysProbe(client, originalHandle) {
  let evidence;
  try {
    evidence = await client.execute(
      `
      return (async () => {
        const evidence = {};
        const check = (ok, code) => {
          if (!ok) throw new Error('FENNEVIA_NAVIGATION_KEYS_' + code);
        };
        const until = async (test, code) => {
          const deadline = Date.now() + 10000;
          while (!test()) {
            check(Date.now() < deadline, code);
            await new Promise(resolve => window.setTimeout(resolve, 20));
          }
        };
        const popup = document.getElementById('fennevia-address-popup-root');
        const input = popup?.querySelector('[data-fennevia-address-popup-input]');
        const command = document.getElementById('Browser:OpenLocation');
        check(input && command, 'CAPABILITY');
        check(!Services.prefs.getBoolPref('browser.urlbar.openintab', false), 'PREFERENCE');
        const phase = () => popup.getAttribute('data-fennevia-address-popup-phase');
        const closed = () => phase() === 'hidden' && !gURLBar.view.isOpen;
        const contentFocused = () => Services.focus.activeWindow === window &&
          document.activeElement === gBrowser.selectedBrowser;
        const open = async () => {
          const event = new CustomEvent('command', { bubbles: true, cancelable: true });
          Object.defineProperty(event, 'sourceEvent', { value: { target: { id: 'focusURLBar' } } });
          command.dispatchEvent(event);
          await until(() => phase() === 'editing' && !input.readOnly &&
            document.activeElement === input, 'EDITING');
        };
        const key = (key, modifiers = {}) => input.dispatchEvent(new KeyboardEvent('keydown', {
          bubbles: true, cancelable: true, view: window, key, code: key, ...modifiers,
        }));
        const destination = 'about:robots';
        const submit = async modifiers => {
          await open();
          input.value = destination;
          input.dispatchEvent(new InputEvent('input', {
            bubbles: true, composed: true, inputType: 'insertText',
          }));
          check(!input.getAttribute('aria-activedescendant') &&
            !popup.querySelector('[role="option"][aria-selected="true"]'), 'SELECTION');
          check(!key('Enter', modifiers), 'ENTER_NOT_HANDLED');
        };
        const loaded = (tab, expected) => tab?.linkedBrowser?.currentURI?.spec === expected &&
          !tab.hasAttribute('busy');
        const original = gBrowser.selectedTab;
        const initialTabs = new Set(gBrowser.openTabs);
        const windows = () => Array.from(Services.wm.getEnumerator('navigator:browser'));
        const initialWindows = new Set(windows());
        check(initialWindows.has(window), 'SOURCE_WINDOW');
        const newWindows = () => windows().filter(win => !initialWindows.has(win) && !win.closed);
        const source = gBrowser.addTrustedTab('about:mozilla', { skipAnimation: true });
        const results = () => gBrowser.openTabs.filter(tab => !initialTabs.has(tab) && tab !== source);
        const atSource = () => gBrowser.selectedTab === source && loaded(source, 'about:mozilla');
        try {
          gBrowser.selectedTab = source;
          await until(() => atSource() && source.isEmpty === false, 'NONEMPTY_SOURCE');
          gBrowser.selectedBrowser.focus();
          await until(() => contentFocused() && closed(), 'INITIAL_FOCUS');
          for (const background of [false, true]) {
            await submit({ altKey: true, shiftKey: background });
            await until(() => results().length === 1 && loaded(results()[0], destination),
              background ? 'BACKGROUND_LOAD' : 'FOREGROUND_LOAD');
            const [opened] = results();
            await until(() => closed() && contentFocused() &&
              gBrowser.selectedTab === (background ? source : opened),
              background ? 'BACKGROUND_FOCUS' : 'FOREGROUND_FOCUS');
            check(loaded(source, 'about:mozilla') && !newWindows().length, 'SOURCE_CHANGED');
            evidence[background ? 'backgroundTab' : 'foregroundTab'] = loaded(opened, destination);
            if (background) {
              // The unchanged selection must not leave a pending submission.
              await open();
              key('Escape');
              await until(() => closed() && contentFocused() && atSource(), 'ESCAPE_FOCUS');
              evidence.escapeFocus = contentFocused();
            }
            gBrowser.removeTab(opened, { animate: false });
            await until(() => atSource() && !results().length, 'TAB_CLEANUP');
          }

          await submit({ shiftKey: true });
          await until(() => newWindows().length === 1, 'WINDOW_OPEN');
          const [other] = newWindows();
          await until(() => loaded(other.gBrowser?.selectedTab, destination) &&
            other.document.documentElement.hasAttribute('data-fennevia-active'), 'WINDOW_LOAD');
          await until(() => closed() && Services.focus.activeWindow === other, 'WINDOW_FOCUS');
          check(atSource() && !results().length && newWindows().length === 1 &&
            other.gBrowser.openTabs.length === 1, 'WINDOW_TARGET');
          evidence.newWindow = loaded(other.gBrowser.selectedTab, destination);
        } finally {
          if (phase() !== 'hidden') key('Escape');
          for (const other of newWindows()) other.close();
          gBrowser.selectedTab = original;
          for (const tab of [...gBrowser.openTabs]) {
            if (!initialTabs.has(tab)) gBrowser.removeTab(tab, { animate: false });
          }
          await until(() => !newWindows().length && gBrowser.openTabs.length === initialTabs.size &&
            gBrowser.selectedTab === original, 'CLEANUP');
        }
        return evidence;
      })();
    `,
      100_000,
    );
  } finally {
    await client.request("WebDriver:SwitchToWindow", {
      handle: originalHandle,
    });
    await client.request("Marionette:SetContext", { value: "chrome" });
  }
  assert.deepEqual(evidence, {
    foregroundTab: true,
    backgroundTab: true,
    newWindow: true,
    escapeFocus: true,
  });
  return evidence;
}
