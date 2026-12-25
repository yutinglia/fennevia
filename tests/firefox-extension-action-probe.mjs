// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";
import { mkdtemp, rmdir, unlink, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";

// Invoked only after the lifecycle harness validates both ownership markers.
// These fixtures need no permissions, content scripts, private access or network.
async function withActions(profile, run) {
  const fixtures = [];
  const files = [];
  const directories = [];
  try {
    for (const mode of ["popup", "click"]) {
      const dir = await mkdtemp(join(profile, "fennevia-action-"));
      directories.push(dir);
      const id = "fennevia-" + mode + "@example.invalid";
      const name = "Fennevia fixture " + mode;
      const popup = mode === "popup";
      const manifest = {
        manifest_version: 2,
        name,
        version: "1.0",
        browser_specific_settings: { gecko: { id } },
        browser_action: {
          default_title: name,
          ...(popup ? { default_popup: "fixture.html" } : {}),
        },
        ...(!popup ? { background: { scripts: ["action.js"] } } : {}),
      };
      const put = async (leaf, content) => {
        const file = join(dir, leaf);
        await writeFile(file, content, { flag: "wx" });
        files.push(file);
      };
      await put("manifest.json", JSON.stringify(manifest));
      await put(
        "fixture.html",
        '<!doctype html><body style="width:180px;height:90px">Fixture</body>',
      );
      if (!popup) {
        await put(
          "action.js",
          `
          let clicked = false;
          const badge = text => browser.browserAction.setBadgeText({ text });
          browser.browserAction.onClicked.addListener((_tab, info) => {
            if (!info) return badge("NA");
            if (info.button !== 0 || !Array.isArray(info.modifiers)) return badge("BAD");
            if (info.modifiers.length) {
              return badge(clicked && info.modifiers.length === 1 && info.modifiers[0] === "Shift" ? "S" : "BAD");
            }
            if (clicked) return badge("2");
            clicked = true;
            return browser.tabs.create({ url: browser.runtime.getURL("fixture.html") });
          });
        `,
        );
      }
      fixtures.push({ id, name, leaf: basename(dir) });
    }
    return await run(fixtures);
  } finally {
    await Promise.all(files.map((file) => unlink(file)));
    await Promise.all(directories.map((dir) => rmdir(dir)));
  }
}

export async function runExtensionActionProbe(client, profile, report) {
  const result = await withActions(profile, (fixtures) =>
    client.execute(
      `
    return (async () => {
      const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
      const { ExtensionParent } = ChromeUtils.importESModule("resource://gre/modules/ExtensionParent.sys.mjs");
      // Firefox 162.0, chrome/remote/content/marionette/interaction.sys.mjs
      // delegates trusted element clicks to this same privileged test helper.
      const { event: input } = ChromeUtils.importESModule("chrome://remote/content/shared/webdriver/Event.sys.mjs");
      const actions = ${JSON.stringify(fixtures)};
      const pref = "fennevia.customize.layout";
      if (Services.prefs.prefHasUserValue(pref)) throw new Error("FENNEVIA_ACTION_FRESH_LAYOUT_REQUIRED");
      const frame = document.getElementById("fennevia-shell-frame-host");
      const top = frame.querySelector('[data-fennevia-edge-panel="top"]');
      const wait = async predicate => {
        const deadline = Date.now() + 4500;
        while (!predicate()) {
          if (Date.now() >= deadline) return false;
          await new Promise(resolve => window.setTimeout(resolve, 25));
        }
        return true;
      };
      const requireState = async predicate => {
        if (!await wait(predicate)) throw new Error("FENNEVIA_ACTION_TIMEOUT");
      };
      const item = i => Array.from(frame.querySelectorAll('[data-fennevia-customize-kind="extension-action"] button'))
        .find(node => node.title === actions[i].name);
      const button = i => Array.from(top.querySelectorAll('button[data-fennevia-toolbar-widget-kind="extension-action"]'))
        .find(node => node.getAttribute("aria-label") === actions[i].name);
      // Firefox 162 ext-browserAction.js builds the action on this inner button.
      const widgetIds = actions.map(action => action.id.replace(/[^a-z0-9_-]/g, "_") + "-browser-action");
      const click = async (i, shiftKey = false) => {
        if (getComputedStyle(top).opacity !== "1") {
          window.dispatchEvent(new KeyboardEvent("keydown", {
            bubbles: true, cancelable: true, altKey: true, ctrlKey: true, shiftKey: true, key: "ArrowUp",
          }));
        }
        await requireState(() => getComputedStyle(top).opacity === "1" && button(i)?.disabled === false);
        const node = button(i);
        const native = document.getElementById(widgetIds[i])?.querySelector(".unified-extensions-item-action-button");
        node.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
        const bounds = node.getBoundingClientRect();
        const x = bounds.left + bounds.width / 2;
        const y = bounds.top + bounds.height / 2;
        if (!native || !node.contains(document.elementFromPoint(x, y))) throw new Error("FENNEVIA_ACTION_TARGET");
        let trusted = false;
        let commands = 0;
        const clicked = e => { trusted = e.isTrusted && e.button === 0 && e.shiftKey === shiftKey; };
        const commanded = e => { if (e.target === native) commands++; };
        node.addEventListener("click", clicked, true);
        native.addEventListener("command", commanded, true);
        try {
          await input.synthesizeMouseAtPoint(x, y, { shiftKey }, window);
          if (!trusted) throw new Error("FENNEVIA_ACTION_CLICK_MISSING");
          evidence.nativeCommands &&= commands === 1;
        } finally {
          native.removeEventListener("command", commanded, true);
          node.removeEventListener("click", clicked, true);
        }
      };
      const initialTabs = new Set(gBrowser.openTabs);
      const installed = [];
      const urls = [];
      const evidence = { nativeCommands: true };
      // Firefox 162, ext-browserAction.js and ExtensionPopups.sys.mjs.
      const popupBrowser = () => urls[0] && Array.from(document.querySelectorAll('panel browser.webextension-popup-browser'))
        .find(browser => browser.currentURI?.spec === urls[0]);
      let phase = "install";
      try {
        for (const action of actions) {
          if (await AddonManager.getAddonByID(action.id)) throw new Error("FENNEVIA_ACTION_CONFLICT");
          const file = Services.dirsvc.get("ProfD", Ci.nsIFile);
          file.append(action.leaf);
          const addon = await AddonManager.installTemporaryAddon(file);
          installed.push(addon);
          urls.push(ExtensionParent.GlobalManager.getExtension(action.id).baseURI.resolve("fixture.html"));
        }
        phase = "palette";
        frame.querySelector('[data-fennevia-action="customize-shell"]').click();
        for (const i of [0, 1]) {
          await requireState(() => item(i));
          phase = "place";
          item(i).click();
          await requireState(() => button(i));
          phase = "palette";
        }
        frame.querySelector("[data-fennevia-customize-close]").click();
        await requireState(() => !frame.hasAttribute("data-fennevia-customize-active"));
        evidence.placed = [0, 1].every(i => button(i)?.disabled === false);
        phase = "popup-click";
        await click(0);
        phase = "popup-view";
        evidence.popup = await wait(() => {
          const browser = popupBrowser();
          const bounds = browser?.getBoundingClientRect();
          return browser?.closest("panel")?.state === "open" && bounds.width > 0 && bounds.height > 0 &&
            getComputedStyle(browser).visibility === "visible";
        });
        const panel = popupBrowser()?.closest("panel");
        evidence.anchored = evidence.popup && button(0).contains(panel.anchorNode);
        if (panel) {
          phase = "popup-close";
          panel.hidePopup();
          await requireState(() => !panel.isConnected || panel.state === "closed");
        }
        phase = "tab-click";
        await click(1);
        phase = "tab-result";
        const badge = () => button(1)?.querySelector(".fennevia-toolbar-widgets__badge")?.textContent;
        const opened = () => !initialTabs.has(gBrowser.selectedTab) &&
          gBrowser.selectedBrowser.currentURI?.spec === urls[1] && gBrowser.openTabs.length === initialTabs.size + 1;
        const invalid = () => ["NA", "BAD"].includes(badge());
        await wait(() => opened() || invalid());
        evidence.opened = opened();
        if (evidence.opened) {
          phase = "badge-click";
          await click(1);
          phase = "badge-result";
          await wait(() => badge() === "2" || invalid());
          evidence.badgeOnly = badge() === "2" && opened();
          phase = "shift-click";
          await click(1, true);
          phase = "shift-result";
          await wait(() => badge() === "S" || invalid());
          evidence.modifier = badge() === "S" && opened();
        }
        evidence.missingInfo = badge() === "NA";
        evidence.invalidInfo = badge() === "BAD";
        evidence.active = document.documentElement.hasAttribute("data-fennevia-active");
      } catch {
        evidence.failure = phase;
      } finally {
        try {
          popupBrowser()?.closest("panel")?.hidePopup();
          if (frame.hasAttribute("data-fennevia-customize-active")) frame.querySelector("[data-fennevia-customize-close]").click();
          if (Services.prefs.prefHasUserValue(pref)) Services.prefs.clearUserPref(pref);
          for (const tab of [...gBrowser.openTabs]) {
            if (urls[1] && !initialTabs.has(tab) && tab.linkedBrowser.currentURI?.spec === urls[1]) gBrowser.removeTab(tab, { animate: false });
          }
        } finally {
          await Promise.all(installed.map(addon => addon.uninstall()));
        }
        evidence.restored = !Services.prefs.prefHasUserValue(pref) && gBrowser.openTabs.length === initialTabs.size &&
          (await Promise.all(actions.map(action => AddonManager.getAddonByID(action.id)))).every(addon => !addon) &&
          await wait(() => !button(0) && !button(1) && widgetIds.every(id => !document.getElementById(id)));
      }
      return evidence;
    })();
  `,
      45000,
    ),
  );
  report(result);
  assert.deepEqual(result, {
    placed: true,
    popup: true,
    anchored: true,
    opened: true,
    badgeOnly: true,
    modifier: true,
    missingInfo: false,
    invalidInfo: false,
    nativeCommands: true,
    active: true,
    restored: true,
  });
  return result;
}
