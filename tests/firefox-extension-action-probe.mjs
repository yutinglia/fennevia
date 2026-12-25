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
    // Keep menu fixtures separate. Firefox remembers a widget's
    // position by extension ID across temporary uninstall and reinstall.
    for (const mode of [
      "popup",
      "click",
      "menu-popup",
      "menu-click",
      "overflow-popup",
    ]) {
      const dir = await mkdtemp(join(profile, "fennevia-action-"));
      directories.push(dir);
      const id = "fennevia-" + mode + "@example.invalid";
      const name = "Fennevia fixture " + mode;
      const popup = mode.endsWith("popup");
      const manifest = {
        manifest_version: 2,
        name,
        version: "1.0",
        browser_specific_settings: { gecko: { id } },
        browser_action: {
          default_title: name,
          default_area: "menupanel",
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
      const [pinnedPopup, pinnedClick, menuPopup, menuClick, overflowPopup] = actions;
      const initialTabs = new Set(gBrowser.openTabs);
      const installed = [];
      const evidence = { nativeCommands: true, menuCommands: true };
      const item = action => Array.from(frame.querySelectorAll('[data-fennevia-customize-kind="extension-action"] button'))
        .find(node => node.title === action.name);
      const button = action => Array.from(top.querySelectorAll('button[data-fennevia-toolbar-widget-kind="extension-action"]'))
        .find(node => node.getAttribute("aria-label") === action.name);
      // Firefox 162 ext-browserAction.js and ExtensionPopups.sys.mjs.
      const actionButton = action => document.getElementById(action.widgetId)?.querySelector(".unified-extensions-item-action-button");
      const menu = () => document.getElementById("unified-extensions-panel");
      const popupPanel = action => action.url && Array.from(document.querySelectorAll('panel browser.webextension-popup-browser'))
        .find(browser => browser.currentURI?.spec === action.url)?.closest("panel");
      const visible = node => {
        const box = node?.getBoundingClientRect();
        return !!box && box.width > 0 && box.height > 0 && getComputedStyle(node).visibility === "visible";
      };
      const hasPopup = action => {
        const panel = popupPanel(action);
        return panel?.state === "open" && visible(panel) && visible(panel.querySelector("browser.webextension-popup-browser"));
      };
      const hide = async panel => {
        if (!panel?.isConnected || panel.state === "closed") return;
        panel.hidePopup();
        await requireState(() => !panel.isConnected || panel.state === "closed");
      };
      const reveal = async () => {
        if (getComputedStyle(top).opacity !== "1") {
          window.dispatchEvent(new KeyboardEvent("keydown", {
            bubbles: true, cancelable: true, altKey: true, ctrlKey: true, shiftKey: true, key: "ArrowUp",
          }));
        }
        await requireState(() => getComputedStyle(top).opacity === "1");
      };
      const press = async (node, native = null, shiftKey = false) => {
        const inMenu = node === native;
        node.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
        let x, y;
        // XUL popup content has its own hit-test surface. Check its actual
        // trusted click and command instead of querying the underlying document.
        await requireState(() => {
          const bounds = node.getBoundingClientRect();
          x = bounds.left + bounds.width / 2;
          y = bounds.top + bounds.height / 2;
          return visible(node) && (inMenu || node.contains(document.elementFromPoint(x, y)));
        });
        let trusted = false;
        let commands = 0;
        const clicked = e => { trusted = e.isTrusted && e.button === 0 && e.shiftKey === shiftKey; };
        const commanded = e => { if (e.target === native && (!inMenu || e.isTrusted)) commands++; };
        node.addEventListener("click", clicked, true);
        native?.addEventListener("command", commanded, true);
        try {
          await input.synthesizeMouseAtPoint(x, y, { shiftKey }, window);
          if (!trusted) throw new Error("FENNEVIA_ACTION_CLICK_MISSING");
          if (inMenu) evidence.menuCommands &&= commands === 1;
          else if (native) evidence.nativeCommands &&= commands === 1;
        } finally {
          native?.removeEventListener("command", commanded, true);
          node.removeEventListener("click", clicked, true);
        }
      };
      let phase = "install";
      const activate = async (action, shiftKey = false) => {
        await reveal();
        if (action !== pinnedPopup && action !== pinnedClick) {
          const puzzle = top.querySelector('button[data-fennevia-browser-tool="extensions"]');
          const area = action === overflowPopup ? "#overflowed-extensions-list" : "#unified-extensions-area";
          await press(puzzle);
          await requireState(() => menu()?.state === "open" && visible(menu()) &&
            menu().anchorNode === puzzle && menu().querySelector(area)?.contains(actionButton(action)) && visible(actionButton(action)));
          const native = actionButton(action);
          await press(native, native);
          return puzzle;
        }
        await requireState(() => button(action)?.disabled === false && actionButton(action));
        const host = button(action);
        await press(host, actionButton(action), shiftKey);
        return host;
      };
      const opened = action => !initialTabs.has(gBrowser.selectedTab) &&
        gBrowser.selectedBrowser.currentURI?.spec === action.url && gBrowser.openTabs.length === initialTabs.size + 1;
      const removeOpened = action => {
        for (const tab of [...gBrowser.openTabs]) {
          if (action.url && !initialTabs.has(tab) && tab.linkedBrowser.currentURI?.spec === action.url) {
            gBrowser.removeTab(tab, { animate: false });
          }
        }
      };
      try {
        for (const action of actions) {
          if (await AddonManager.getAddonByID(action.id)) throw new Error("FENNEVIA_ACTION_CONFLICT");
          action.widgetId = action.id.replace(/[^a-z0-9_-]/g, "_") + "-browser-action";
          const file = Services.dirsvc.get("ProfD", Ci.nsIFile);
          file.append(action.leaf);
          const addon = await AddonManager.installTemporaryAddon(file);
          installed.push(addon);
          action.url = ExtensionParent.GlobalManager.getExtension(action.id).baseURI.resolve("fixture.html");
        }
        // ExtensionActions.sys.mjs ignores a personaltoolbar manifest default
        // when hidden. Let Firefox overflow a real user placement instead.
        phase = "overflow-placement";
        CustomizableUI.addWidgetToArea(overflowPopup.widgetId, CustomizableUI.AREA_BOOKMARKS);
        phase = "palette";
        frame.querySelector('[data-fennevia-action="customize-shell"]').click();
        for (const action of [pinnedPopup, pinnedClick]) {
          await requireState(() => item(action));
          item(action).click();
          await requireState(() => button(action));
        }
        frame.querySelector("[data-fennevia-customize-close]").click();
        await requireState(() => !frame.hasAttribute("data-fennevia-customize-active"));
        evidence.placed = [pinnedPopup, pinnedClick].every(action => button(action)?.disabled === false);
        phase = "popup-click";
        const host = await activate(pinnedPopup);
        evidence.popup = await wait(() => hasPopup(pinnedPopup));
        const panel = popupPanel(pinnedPopup);
        evidence.anchored = evidence.popup && host.contains(panel.anchorNode);
        await hide(panel);
        phase = "tab-click";
        await activate(pinnedClick);
        const badge = () => button(pinnedClick)?.querySelector(".fennevia-toolbar-widgets__badge")?.textContent;
        const invalid = () => ["NA", "BAD"].includes(badge());
        await wait(() => opened(pinnedClick) || invalid());
        evidence.opened = opened(pinnedClick);
        if (evidence.opened) {
          phase = "badge-click";
          await activate(pinnedClick);
          await wait(() => badge() === "2" || invalid());
          evidence.badgeOnly = badge() === "2" && opened(pinnedClick);
          phase = "shift-click";
          await activate(pinnedClick, true);
          await wait(() => badge() === "S" || invalid());
          evidence.modifier = badge() === "S" && opened(pinnedClick);
        }
        evidence.missingInfo = badge() === "NA";
        evidence.invalidInfo = badge() === "BAD";
        removeOpened(pinnedClick);
        await requireState(() => gBrowser.openTabs.length === initialTabs.size);

        for (const [key, action] of [["menu", menuPopup], ["overflow", overflowPopup]]) {
          phase = key + "-popup";
          const puzzle = await activate(action);
          evidence[key + "Popup"] = await wait(() => menu().state === "closed" && hasPopup(action));
          const child = popupPanel(action);
          evidence[key + "Anchor"] = child?.anchorNode === puzzle && visible(puzzle) && getComputedStyle(top).opacity === "1";
          await hide(child);
          await hide(menu());
        }
        phase = "menu-tab";
        await activate(menuClick);
        evidence.menuTab = await wait(() => opened(menuClick));
        await hide(menu());
        if (evidence.menuTab) {
          phase = "menu-badge";
          await activate(menuClick);
          evidence.menuBadge = await wait(() => actionButton(menuClick)?.getAttribute("badge") === "2") && opened(menuClick);
          await hide(menu());
        }
        evidence.active = document.documentElement.hasAttribute("data-fennevia-active");
      } catch {
        evidence.failure = phase;
      } finally {
        try {
          popupPanel(pinnedPopup)?.hidePopup();
          popupPanel(menuPopup)?.hidePopup();
          popupPanel(overflowPopup)?.hidePopup();
          menu()?.hidePopup();
          if (frame.hasAttribute("data-fennevia-customize-active")) frame.querySelector("[data-fennevia-customize-close]").click();
          if (Services.prefs.prefHasUserValue(pref)) Services.prefs.clearUserPref(pref);
          removeOpened(pinnedClick);
          removeOpened(menuClick);
        } finally {
          await Promise.all(installed.map(addon => addon.uninstall()));
        }
        evidence.restored = !Services.prefs.prefHasUserValue(pref) && gBrowser.openTabs.length === initialTabs.size &&
          (await Promise.all(actions.map(action => AddonManager.getAddonByID(action.id)))).every(addon => !addon) &&
          await wait(() => actions.every(action => !button(action) && !document.getElementById(action.widgetId)));
      }
      return evidence;
    })();
  `,
      75000,
    ),
  );
  report(result);
  assert.deepEqual(result, {
    menuCommands: true,
    menuPopup: true,
    menuAnchor: true,
    overflowPopup: true,
    overflowAnchor: true,
    menuTab: true,
    menuBadge: true,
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
