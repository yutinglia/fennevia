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
function previewFor(window: NativeRecord, handoff?: NativeRecord) {
  const browser = window.gBrowser;
  const container = isNativeRecord(browser) ? browser.tabContainer : null;
  const panel = getDocumentElementById(window, "tab-preview-panel");
  if (
    !isOwnedElement(container, window.document, "tabs") ||
    !isOwnedElement(panel, window.document, "panel") ||
    !isNativeEventTarget(panel) ||
    !isFunction(panel.moveToAnchor) ||
    (panel.state !== "closed" &&
      (panel !== handoff || panel.state !== "showing"))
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
    handoff: () => NativeRecord | undefined;
    close: (waitForHide?: boolean) => void;
    release: () => void;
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
      active.close(!disposed);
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
      const handoff = active?.handoff();
      if (active && !handoff) return active.host === host && active.tab === tab;
      const preview = previewFor(window, handoff);
      if (!preview) return false;
      active?.release();
      const { panel } = preview;
      const subscriptions: IdempotentDisposer[] = [];
      let requested = false;
      let closing = false;
      const ownsAnchor = () =>
        panel.anchorNode === host || panel.anchorNode === tab;
      const release = () => {
        if (active?.release !== release) return;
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
      };
      const close = (waitForHide = false) => {
        if (active?.release !== release) return;
        if (!requested) return release();
        try {
          if (
            preview.current() &&
            (panel.state === "closed" ||
              (panel.state === "showing" && panel.anchorNode == null) ||
              ownsAnchor())
          ) {
            if (!closing) {
              closing = true;
              preview.deactivate(null, { force: true });
            }
            // Firefox waits for popupshown before hiding an opening panel.
            // Keep correcting late thumbnail updates until it hides or the
            // next button takes over this same in-flight preview.
            if (waitForHide && panel.state === "showing") return;
          }
        } catch (error) {
          report(
            "window.gBrowser.tabContainer.previewPanel.tabPanel.deactivate",
            error,
          );
        }
        release();
      };
      const position = () => {
        if (active?.release !== release) return;
        try {
          if (!preview.current()) return release();
          // Firefox can finish preparing its preview before the delayed
          // popup opens. It also restores the native anchor on each update.
          if (panel.state !== "showing" && panel.state !== "open") return;
          const anchor = panel.anchorNode;
          if (anchor == null && panel.state === "showing") return;
          if (!ownsAnchor()) return release();
          const placement = tabPopupPosition(window, host, "tab");
          if (!placement || !eligible(window, tab)) {
            close();
            return;
          }
          if (anchor === tab) {
            preview.move(host, placement, 0, 0);
            if (panel.anchorNode !== host) close();
          }
        } catch (error) {
          close();
          report("document.tab-preview-panel.moveToAnchor", error);
        }
      };
      const onPanel = (event: unknown) => {
        if (
          !isNativeRecord(event) ||
          (event.originalTarget ?? event.target) !== panel
        )
          return;
        if (event.type === "popuphidden") release();
        else position();
      };
      active = {
        tab,
        host,
        close,
        release,
        handoff: () =>
          closing &&
          preview.current() &&
          panel.state === "showing" &&
          ownsAnchor()
            ? panel
            : undefined,
      };
      for (const type of [
        "popupshowing",
        "popupshown",
        "TabPreviewUpdated",
        "popuphidden",
      ]) {
        subscriptions.push(boundary.subscribe(panel, type, onPanel));
      }
      subscriptions.push(boundary.subscribe(tab, "TabClose", () => close()));
      symbol = "window.gBrowser.tabContainer.previewPanel.activate";
      requested = true;
      preview.activate(tab);
      if (handoff) position();
      return active?.release === release;
    } catch (error) {
      active?.close();
      report(symbol, error);
      return false;
    }
  }

  return Object.freeze({
    start,
    stop,
    dispose: createIdempotentDisposer(() => {
      disposed = true;
      active?.close();
    }),
  });
}
