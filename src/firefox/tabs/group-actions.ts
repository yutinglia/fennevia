// SPDX-License-Identifier: MPL-2.0
import {
  createIdempotentDisposer,
  isFirefoxBridgeError,
  type FirefoxBridgeBoundary,
} from "../bridge-boundary.ts";
import {
  createTabsError,
  getDocumentElementById,
  isFunction,
  isOwnedElement,
  isNativeEventTarget,
  isNativeRecord,
  type NativeRecord,
  type NativeTab,
} from "./support.ts";

// Firefox 162, Tabbrowser.sys.mjs and tabgroup-menu.mjs. Firefox installs
// this owner at startup. Reading its panel does not open or initialize it.
function editorFor(window: NativeRecord) {
  const browser = window.gBrowser;
  const owner = isNativeRecord(browser) ? browser.tabGroupMenu : null;
  if (
    !isOwnedElement(owner, window.document, "tabgroup-menu") ||
    owner !== getDocumentElementById(window, "tab-group-editor") ||
    !isFunction(owner.openEditModal) ||
    !isFunction(owner.close)
  )
    return null;
  const panel = owner.panel;
  if (
    !isOwnedElement(panel, window.document, "panel") ||
    panel.parentNode !== owner ||
    !isNativeEventTarget(panel) ||
    !isFunction(panel.openPopup) ||
    !isFunction(panel.hidePopup) ||
    !isFunction(panel.moveToAnchor) ||
    typeof panel.state !== "string"
  )
    return null;
  return {
    owner,
    panel,
    open: owner.openEditModal,
    close: owner.close,
    move: panel.moveToAnchor,
  };
}

function groupMember(
  window: NativeRecord,
  tab: NativeTab,
  group: unknown,
): boolean {
  const browser = window.gBrowser;
  if (
    !isOwnedElement(group, window.document, "tab-group") ||
    tab.group !== group ||
    tab.ownerDocument !== window.document ||
    tab.isConnected !== true ||
    tab.isOpen !== true ||
    !isNativeRecord(browser) ||
    !Array.isArray(browser.openTabs) ||
    !browser.openTabs.includes(tab)
  )
    return false;
  // Firefox flattens split-view wrappers in this list.
  const members = group.tabs;
  return Array.isArray(members) && members.includes(tab);
}

function hostPosition(window: NativeRecord, host: unknown) {
  const frame = getDocumentElementById(window, "fennevia-shell-frame-host");
  if (
    !isOwnedElement(host, window.document, "button") ||
    host.disabled === true ||
    !isFunction(host.matches) ||
    !host.matches(
      'button[data-fennevia-tab-group][data-fennevia-action="toggle-tab-group"]',
    ) ||
    !isNativeRecord(frame) ||
    typeof frame.namespaceURI !== "string" ||
    host.namespaceURI !== frame.namespaceURI ||
    !isFunction(frame.contains) ||
    !frame.contains(host) ||
    !isFunction(host.getBoundingClientRect) ||
    !isFunction(host.closest)
  )
    return null;
  const rect = host.getBoundingClientRect();
  if (
    !isNativeRecord(rect) ||
    typeof rect.width !== "number" ||
    !(rect.width > 0) ||
    typeof rect.height !== "number" ||
    !(rect.height > 0)
  )
    return null;
  const edge = host.closest("[data-fennevia-surface-root]");
  if (!isNativeRecord(edge) || !isFunction(edge.getAttribute)) return null;
  switch (edge.getAttribute("data-fennevia-edge")) {
    case "top":
      return "after_start";
    case "bottom":
      return "before_start";
    case "left":
      return "end_before";
    case "right":
      return "start_before";
    default:
      return null;
  }
}

export function createTabGroupActions({
  boundary,
  onError,
  onPopupChange,
}: Readonly<{
  boundary: FirefoxBridgeBoundary;
  onError: (error: unknown) => void;
  onPopupChange: (open: boolean) => void;
}>) {
  let disposed = false;
  let dismiss: (() => boolean) | null = null;
  const failure = (symbol: string, cause?: unknown) =>
    createTabsError(
      boundary,
      "FENNEVIA_FIREFOX_TAB_GROUP_EDITOR_REJECTED",
      "firefox-tabs-group-editor",
      symbol,
      cause,
    );

  function canEdit(window: NativeRecord): boolean {
    if (disposed) return false;
    boundary.assertOwnsWindow(window);
    try {
      return editorFor(window) !== null;
    } catch (error) {
      throw failure("window.gBrowser.tabGroupMenu", error);
    }
  }

  function open(
    window: NativeRecord,
    tab: NativeTab,
    group: unknown,
    host: unknown,
  ): void {
    if (disposed || dismiss)
      throw failure("window.gBrowser.tabGroupMenu.panel");
    boundary.assertOwnsWindow(window);
    let cancel: (() => boolean) | undefined;
    let symbol = "MozTabbrowserTab.group";
    try {
      if (!groupMember(window, tab, group)) throw failure(symbol);
      symbol = "tabs.groupEditor.host";
      const position = hostPosition(window, host);
      if (!position) throw failure(symbol);
      symbol = "window.gBrowser.tabGroupMenu.panel";
      const editor = editorFor(window);
      if (editor?.panel.state !== "closed") throw failure(symbol);
      const { panel, owner } = editor;
      let held = false;
      const ownsEditor = () =>
        isNativeRecord(window.gBrowser) &&
        window.gBrowser.tabGroupMenu === owner &&
        owner.panel === panel &&
        owner.activeGroup === group &&
        owner.createMode === false &&
        (panel.state === "showing" || panel.state === "open");

      const unsubscribe = boundary.subscribe(panel, "popuphidden", (event) => {
        if (
          isNativeRecord(event) &&
          (event.originalTarget ?? event.target) === panel
        ) {
          release();
        }
      });
      const release = createIdempotentDisposer(() => {
        dismiss = null;
        try {
          unsubscribe();
        } catch (error) {
          onError(
            failure(
              "window.gBrowser.tabGroupMenu.panel.removeEventListener",
              error,
            ),
          );
        }
        if (held) onPopupChange(false);
      });
      cancel = createIdempotentDisposer(() => {
        try {
          if (ownsEditor()) Reflect.apply(editor.close, owner, []);
        } catch (error) {
          onError(failure("window.gBrowser.tabGroupMenu.close", error));
        } finally {
          release();
        }
      });
      dismiss = cancel;

      symbol = "window.gBrowser.tabGroupMenu.openEditModal";
      Reflect.apply(editor.open, owner, [group]);
      if (
        dismiss !== cancel ||
        !ownsEditor() ||
        !groupMember(window, tab, group)
      )
        throw failure(symbol);
      // The panel is anonymous. Re-anchor while it is showing so NativeUi
      // recognizes the project host without an ID token or a native DOM edit.
      symbol = "window.gBrowser.tabGroupMenu.panel.moveToAnchor";
      if (hostPosition(window, host) !== position) throw failure(symbol);
      Reflect.apply(editor.move, panel, [host, position, 0, 0]);
      if (dismiss !== cancel || !ownsEditor() || panel.anchorNode !== host)
        throw failure(symbol);
      held = true;
      onPopupChange(true);
    } catch (error) {
      if (dismiss === cancel) cancel?.();
      if (isFirefoxBridgeError(error)) throw error;
      throw failure(symbol, error);
    }
  }

  return Object.freeze({
    canEdit,
    open,
    dispose: createIdempotentDisposer(() => {
      disposed = true;
      dismiss?.();
    }),
  });
}
