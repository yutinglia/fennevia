// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";
import { firefoxIconUrls, trustIconUrls } from "../src/shell/firefox-icons.ts";
import { builtinIconUrlByWidgetId } from "../src/firefox/toolbar-widgets/native-support.ts";

// Run inside the marked lifecycle fixture. Only fixed project resources go in,
// only counts and booleans come out. Never read extension labels or icon URLs.
export async function runWidgetPresentationProbe(client, report) {
  const icons = [
    ...new Set([
      ...Object.values(firefoxIconUrls),
      ...Object.values(trustIconUrls),
      ...builtinIconUrlByWidgetId.values(),
    ]),
  ];
  for (const icon of icons) {
    assert.match(
      icon,
      /^(?:chrome:\/\/(?:browser|global|devtools|mozapps)|resource:\/\/content-accessible)\/[\w./-]+\.svg$/u,
    );
  }
  const evidence = await client.execute(`
    return (async () => {
      const icons = ${JSON.stringify(icons)};
      const results = await Promise.all(icons.map(async url => {
        const image = new window.Image();
        image.src = url;
        try { await image.decode(); return true; } catch { return false; }
      }));
      const frame = document.getElementById("fennevia-shell-frame-host");
      const wait = async condition => {
        const end = Date.now() + 5000;
        while (!condition()) {
          if (Date.now() >= end) throw new Error("FENNEVIA_PALETTE_TIMEOUT");
          await new Promise(resolve => window.setTimeout(resolve, 20));
        }
      };
      const selector = '[data-fennevia-customize-kind="built-in"] [data-fennevia-customize-add]';
      const result = { icons: icons.length, failedIcons: results.filter(ok => !ok).length };
      try {
        frame.querySelector('[data-fennevia-action="customize-shell"]').click();
        await wait(() => frame.querySelector(selector));
        await document.l10n.ready;
        const tiles = Array.from(frame.querySelectorAll(selector));
        // Use the native localization contract available on this build.
        // The pre-160 baseline still uses properties for six of these names.
        const keys = ["toolbar-button-firefox-view-3"];
        if (typeof window.CustomizableUI.getLocalizedProperty !== "function") {
          keys.push(
            "toolbar-button-find", "toolbar-button-history", "toolbar-button-developer",
            "toolbar-button-forget", "toolbar-zoom-controls", "toolbar-edit-controls",
            "toolbar-button-mini-window"
          );
        }
        const messages = await document.l10n.formatMessages(keys.map(id => ({ id, args: {shortcut: ""} })));
        const labels = messages.map(m => m?.attributes?.find(a => a.name === "label")?.value);
        result.builtins = tiles.length;
        result.missing = labels.filter(label => !label || !tiles.some(tile => tile.title === label)).length;
        result.generic = tiles.filter(tile => !tile.title || tile.title === "Toolbar item").length;
        result.checkedLabels = keys.length;
      } finally {
        frame.querySelector("[data-fennevia-customize-close]")?.click();
        await wait(() => !frame.hasAttribute("data-fennevia-customize-active"));
      }
      return result;
    })();
  `);
  report({ presentation: evidence });
  assert.equal(evidence.failedIcons, 0);
  assert.ok(evidence.builtins > 0);
  assert.equal(evidence.generic, 0);
  assert.equal(evidence.missing, 0);
}
