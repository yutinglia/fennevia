// SPDX-License-Identifier: MPL-2.0
import {
  createIdempotentDisposer,
  type FirefoxBridgeBoundary,
  type IdempotentDisposer,
} from "../bridge-boundary.ts";
import {
  createTabsError,
  isFunction,
  isNativeEventTarget,
  isNativeRecord,
  type NativeRecord,
  type NativeTab,
} from "./support.ts";

function contentHasFocus(
  window: NativeRecord,
  browser: NativeRecord,
  tab: NativeTab,
) {
  const focus = isNativeRecord(window.Services) ? window.Services.focus : null;
  const content = browser.selectedBrowser;
  const document = window.document;
  return (
    window.closed !== true &&
    isNativeRecord(focus) &&
    focus.activeWindow === window &&
    window.gBrowser === browser &&
    browser.selectedTab === tab &&
    isNativeRecord(document) &&
    document.defaultView === window &&
    tab.ownerDocument === document &&
    tab.closing !== true &&
    isNativeRecord(content) &&
    document.activeElement === content &&
    isFunction(content.hasAttribute) &&
    content.hasAttribute("tabDialogShowing") === false &&
    !(isNativeRecord(window.gURLBar) && window.gURLBar.focused === true)
  );
}

// Firefox 162 AsyncTabSwitcher.sys.mjs:443–465, 668–677, 1210–1216.
// The native switch can move focus to content after the shell's first render.
export function createSelectionFocus(
  boundary: FirefoxBridgeBoundary,
  onError: (error: unknown) => void,
) {
  let pending: { tab: NativeTab; stop: IdempotentDisposer } | undefined;
  const cancel = (tab?: unknown) => {
    if (tab === undefined || pending?.tab === tab) pending?.stop();
  };
  const report = (error: unknown) =>
    onError(
      createTabsError(
        boundary,
        "FENNEVIA_FIREFOX_TAB_FOCUS_FAILED",
        "firefox-tabs-event",
        "window.gBrowser.TabSwitched",
        error,
      ),
    );

  function watch(
    window: NativeRecord,
    tab: NativeTab,
    onContentFocus: () => void,
  ) {
    const browser = window.gBrowser;
    if (
      !isNativeEventTarget(window) ||
      !isNativeEventTarget(browser) ||
      !isNativeRecord(browser.tabpanels) ||
      browser.selectedTab !== tab
    )
      return;
    const subscriptions: IdempotentDisposer[] = [];
    const stop = createIdempotentDisposer(() => {
      pending = undefined;
      let firstError: unknown;
      for (const unsubscribe of subscriptions.splice(0)) {
        try {
          unsubscribe();
        } catch (error) {
          firstError ??= error;
        }
      }
      if (firstError !== undefined) report(firstError);
    });
    const switched = (event: unknown) => {
      if (pending?.stop !== stop) return;
      try {
        // Tabbrowser.sys.mjs:578–588 forwards events to its tabpanels.
        if (
          !isNativeRecord(event) ||
          event.target !== browser.tabpanels ||
          !isNativeRecord(event.detail) ||
          event.detail.tab !== tab
        )
          return;
        stop();
        boundary.assertOwnsWindow(window);
        if (contentHasFocus(window, browser, tab)) onContentFocus();
      } catch (error) {
        stop();
        report(error);
      }
    };
    pending = { tab, stop };
    try {
      subscriptions.push(boundary.subscribe(browser, "TabSwitched", switched));
      for (const type of ["keydown", "pointerdown", "dragstart", "deactivate"])
        subscriptions.push(boundary.subscribe(window, type, stop, true));
      return stop;
    } catch (error) {
      stop();
      report(error);
    }
  }

  return { cancel, watch };
}
