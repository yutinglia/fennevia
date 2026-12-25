// SPDX-License-Identifier: MPL-2.0
import {
  createIdempotentDisposer,
  type FirefoxBridgeBoundary,
  type IdempotentDisposer,
} from "../bridge-boundary.ts";
import {
  createTabsError,
  getDocumentElementById,
  isFunction,
  isNativeEventTarget,
  isNativeRecord,
  isOwnedElement,
  tabPopupPosition,
  type NativeRecord,
  type NativeTab,
} from "./support.ts";

function eligible(window: NativeRecord, tab: NativeTab): boolean {
  const browser = window.gBrowser;
  const tabs = isNativeRecord(browser) ? browser.openTabs : null;
  const prefs = isNativeRecord(window.Services) ? window.Services.prefs : null;
  return (
    isOwnedElement(tab, window.document, "tab") &&
    tab.isOpen === true &&
    tab.visible === true &&
    Array.isArray(tabs) &&
    tabs.includes(tab) &&
    isNativeRecord(prefs) &&
    isFunction(prefs.getBoolPref) &&
    prefs.getBoolPref("browser.tabs.hoverPreview.enabled", false) === true &&
    prefs.getBoolPref("browser.tabs.hoverPreview.showThumbnails", false) ===
      true &&
    prefs.getBoolPref("ui.popup.disable_autohide", false) === false
  );
}

// Firefox 162 tabs.mjs and tab-hover-preview.mjs. Only the native tab
// container may initialize the shared owner. It owns its delay, all panel
// contents, external-popup tracking and the lifetime of its own listeners.
function previewFor(window: NativeRecord) {
  const browser = window.gBrowser;
  const container = isNativeRecord(browser) ? browser.tabContainer : null;
  const panel = getDocumentElementById(window, "tab-preview-panel");
  if (
    !isOwnedElement(container, window.document, "tabs") ||
    !isOwnedElement(panel, window.document, "panel") ||
    !isNativeEventTarget(panel) ||
    !isFunction(panel.moveToAnchor) ||
    panel.state !== "closed"
  )
    return null;
  if (!container.previewPanel) {
    if (!isFunction(container.ensureTabPreviewPanelLoaded)) return null;
    container.ensureTabPreviewPanelLoaded();
  }
  const owner = container.previewPanel;
  if (
    !isNativeRecord(owner) ||
    !isFunction(owner.activate) ||
    !isFunction(owner.shouldActivate) ||
    owner.shouldActivate() !== true
  )
    return null;
  const tabPanel = owner.tabPanel;
  if (
    !isNativeRecord(tabPanel) ||
    tabPanel.panelElement !== panel ||
    !isFunction(tabPanel.deactivate)
  )
    return null;
  return {
    panel,
    activate: owner.activate.bind(owner),
    deactivate: tabPanel.deactivate.bind(tabPanel),
    move: panel.moveToAnchor.bind(panel),
    current: () =>
      window.gBrowser === browser &&
      isNativeRecord(browser) &&
      browser.tabContainer === container &&
      container.previewPanel === owner &&
      owner.tabPanel === tabPanel &&
      tabPanel.panelElement === panel &&
      panel.isConnected === true,
  };
}

export function createTabPreview({
  boundary,
  onError,
}: Readonly<{
  boundary: FirefoxBridgeBoundary;
  onError: (error: unknown) => void;
}>) {
  const normal = boundary.snapshot().windowKind === "normal";
  let disposed = false;
  let active: {
    host: unknown;
    tab: NativeTab;
    end: (close: boolean) => void;
  } | null = null;
  const report = (symbol: string, cause: unknown) =>
    onError(
      createTabsError(
        boundary,
        "FENNEVIA_FIREFOX_TAB_PREVIEW_FAILED",
        "firefox-tabs-preview",
        symbol,
        cause,
      ),
    );

  function stop(host?: unknown): void {
    if (active && (host === undefined || host === active.host))
      active.end(true);
  }

  function start(window: NativeRecord, tab: NativeTab, host: unknown): boolean {
    if (disposed || !normal) return false;
    boundary.assertOwnsWindow(window);
    if (active && (active.host !== host || active.tab !== tab)) stop();
    let symbol = "window.gBrowser.tabContainer.previewPanel";
    try {
      if (
        !eligible(window, tab) ||
        !isNativeEventTarget(tab) ||
        !tabPopupPosition(window, host, "tab")
      ) {
        stop();
        return false;
      }
      if (active) return true;
      const preview = previewFor(window);
      if (!preview) return false;
      const { panel } = preview;
      const subscriptions: IdempotentDisposer[] = [];
      let requested = false;
      const end = (close: boolean) => {
        if (active?.end !== end) return;
        active = null;
        for (const unsubscribe of subscriptions) {
          try {
            unsubscribe();
          } catch (error) {
            report(
              "window.gBrowser.tabContainer.previewPanel.removeEventListener",
              error,
            );
          }
        }
        if (!close || !requested) return;
        try {
          if (
            preview.current() &&
            (panel.state === "closed" ||
              (panel.state === "showing" && panel.anchorNode == null) ||
              panel.anchorNode === host ||
              panel.anchorNode === tab)
          ) {
            // Use the tab panel's native TabSelect path. Never reset the
            // shared owner or dismiss a Firefox group or note preview.
            preview.deactivate(null, { force: true });
          }
        } catch (error) {
          report(
            "window.gBrowser.tabContainer.previewPanel.tabPanel.deactivate",
            error,
          );
        }
      };
      const position = (event: unknown) => {
        if (
          active?.end !== end ||
          !isNativeRecord(event) ||
          (event.originalTarget ?? event.target) !== panel
        )
          return;
        try {
          if (event.type === "popuphidden" || !preview.current()) {
            end(false);
            return;
          }
          // Firefox can finish preparing its preview before the delayed
          // popup opens. It also restores the native anchor on each update.
          if (panel.state !== "showing" && panel.state !== "open") return;
          const anchor = panel.anchorNode;
          if (anchor == null && panel.state === "showing") return;
          if (anchor !== tab && anchor !== host) {
            end(false);
            return;
          }
          const placement = tabPopupPosition(window, host, "tab");
          if (!placement || !eligible(window, tab)) {
            end(true);
            return;
          }
          if (anchor === tab) {
            preview.move(host, placement, 0, 0);
            if (panel.anchorNode !== host) end(true);
          }
        } catch (error) {
          end(true);
          report("document.tab-preview-panel.moveToAnchor", error);
        }
      };
      active = { tab, host, end };
      for (const type of ["popupshown", "TabPreviewUpdated", "popuphidden"]) {
        subscriptions.push(boundary.subscribe(panel, type, position));
      }
      subscriptions.push(boundary.subscribe(tab, "TabClose", () => end(true)));
      symbol = "window.gBrowser.tabContainer.previewPanel.activate";
      requested = true;
      preview.activate(tab);
      return active?.end === end;
    } catch (error) {
      stop();
      report(symbol, error);
      return false;
    }
  }

  return Object.freeze({
    start,
    stop,
    dispose: createIdempotentDisposer(() => {
      disposed = true;
      stop();
    }),
  });
}
