// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";

// Dedicated disposable profile with all three widgets enabled before startup.
// Exercise native owners through the real palette. Never press Delete or
// select content, and never return localized text, widget IDs or prefs.
export async function runNativeWidgetsProbe(client, report) {
  const result = await client.execute(
    `
    return (async () => {
      const frame = document.getElementById("fennevia-shell-frame-host");
      const layout = "fennevia.customize.layout";
      const ids = ["mini-window-button", "tab-groups-button", "fire-button"];
      const cui = window.CustomizableUI;
      if (Services.prefs.prefHasUserValue(layout) ||
          !["browser.mini-window.enabled", "browser.toolbars.tab-groups.enabled", "browser.fireButton.enabled"]
            .every(key => Services.prefs.getBoolPref(key, false))) {
        throw new Error("FENNEVIA_WIDGET_FIXTURE_REQUIRED");
      }
      const placements = ids.map(id => cui.getPlacementOfWidget(id));
      const { ScreenshotsUtils, UIPhases } = ChromeUtils.importESModule(
        "moz-src:///browser/components/screenshots/ScreenshotsUtils.sys.mjs"
      );
      const browser = window.gBrowser.selectedBrowser;
      const messages = await document.l10n.formatMessages(
        ["toolbar-button-mini-window", "toolbar-button-tab-groups", "fire-button-toolbar-button2"]
          .map(id => ({ id }))
      );
      const labels = messages.map(m => m?.attributes?.find(a => a.name === "label")?.value);
      const wait = async predicate => {
        const deadline = Date.now() + 4000;
        while (!predicate()) {
          if (Date.now() > deadline) throw new Error("FENNEVIA_NATIVE_WIDGET_TIMEOUT");
          await new Promise(resolve => window.setTimeout(resolve, 20));
        }
      };
      const find = (selector, attribute, label) =>
        Array.from(frame.querySelectorAll(selector)).find(b => b.getAttribute(attribute) === label);
      const button = index => find('button[data-fennevia-toolbar-widget-kind="built-in"]', "aria-label", labels[index]);
      const openTop = async () => {
        const top = frame.querySelector('[data-fennevia-edge-panel="top"]');
        if (getComputedStyle(top).opacity !== "1") {
          window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", ctrlKey: true, shiftKey: true, altKey: true, bubbles: true, cancelable: true }));
          await wait(() => getComputedStyle(top).opacity === "1");
        }
      };
      let phase = "palette";
      let panel;
      const evidence = {};
      try {
        if (!labels.every(Boolean)) throw new Error("FENNEVIA_NATIVE_WIDGET_LABEL");
        frame.querySelector('[data-fennevia-action="customize-shell"]').click();
        await wait(() => frame.hasAttribute("data-fennevia-customize-active"));
        for (const [index, label] of labels.entries()) {
          phase = "add-" + index;
          const tile = () => find('[data-fennevia-customize-kind="built-in"] button', "title", label);
          await wait(tile);
          tile().click();
          await wait(() => button(index));
        }
        frame.querySelector("[data-fennevia-customize-close]").click();
        await wait(() => !frame.hasAttribute("data-fennevia-customize-active"));
        evidence.placed = ids.every((id, i) => document.getElementById(id)?.isConnected && button(i)?.disabled === false);
        phase = "mini";
        await openTop();
        button(0).click();
        await wait(() => ScreenshotsUtils.getUIPhase(browser) === UIPhases.INITIAL);
        evidence.mini = ScreenshotsUtils.browserToScreenshotsState.get(browser)?.mode === "mini-window";
        ScreenshotsUtils.cancel(browser, "Escape");
        await wait(() => ScreenshotsUtils.getUIPhase(browser) === UIPhases.CLOSED);
        for (const [index, viewId] of [[1, "toolbar-tabGroupsListView"], [2, "fire-button-panel"]]) {
          phase = index === 1 ? "groups" : "fire";
          await openTop();
          button(index).click();
          const view = () => document.getElementById(viewId);
          await wait(() => view()?.closest("panel")?.state === "open" && view().getBoundingClientRect().height > 0);
          panel = view().closest("panel");
          evidence[phase] = panel.anchorNode === button(index) || button(index).contains(panel.anchorNode);
          if (index === 2) {
            phase = "fire-cancel";
            const cancel = view().querySelector("#fire-button-panel-cancel-button");
            await wait(() => cancel?.getBoundingClientRect().width > 0 && !cancel.disabled);
            cancel.click();
          } else {
            panel.hidePopup();
          }
          await wait(() => panel.state === "closed");
          panel = null;
        }
        evidence.active = document.documentElement.hasAttribute("data-fennevia-active");
      } catch {
        evidence.failure = phase;
      } finally {
        panel?.hidePopup();
        if (ScreenshotsUtils.getUIPhase(browser) !== UIPhases.CLOSED) ScreenshotsUtils.cancel(browser, "Escape");
        if (frame.hasAttribute("data-fennevia-customize-active")) frame.querySelector("[data-fennevia-customize-close]").click();
        Services.prefs.clearUserPref(layout);
        for (const [i, id] of ids.entries()) {
          if (!placements[i] && cui.getPlacementOfWidget(id)) cui.removeWidgetFromArea(id);
        }
        evidence.restored = !Services.prefs.prefHasUserValue(layout) && ids.every((id,i) =>
          cui.getPlacementOfWidget(id)?.area === placements[i]?.area);
      }
      return evidence;
    })();
  `,
    30000,
  );
  report(result);
  assert.deepEqual(result, {
    placed: true,
    mini: true,
    groups: true,
    fire: true,
    active: true,
    restored: true,
  });
  return result;
}
