// SPDX-License-Identifier: MPL-2.0
import type { FirefoxBridgeBoundary } from "../bridge-boundary.ts";
import {
  getDocumentElementById,
  isEventTarget,
  isFunction,
  isNativeRecord,
  isPanelElement,
  LISTENER_OPTIONS,
  type NativePanel,
  type NativeRecord,
} from "./support.ts";

const ACTION =
  ":is(#unified-extensions-area, #overflowed-extensions-list) .unified-extensions-item-action-button.webextension-browser-action";
// Match the Firefox PanelMultiView ViewShowing blocker deadline.
const VIEW_TIMEOUT_MS = 10_000;

// CustomizableUI closes the list before calling showSubView with the same
// command. Keep the existing edge hold until Firefox finishes the action.
export function watchExtensionMenu(
  boundary: FirefoxBridgeBoundary,
  owner: NativeRecord,
  list: NativePanel,
  host: NativeRecord,
  release: () => void,
) {
  const { setTimeout, clearTimeout } = owner;
  if (
    !isEventTarget(list) ||
    list.anchorNode !== host ||
    !isFunction(setTimeout) ||
    !isFunction(clearTimeout)
  )
    return;

  let closed = false;
  let opening = false;
  let child: NativePanel | undefined;
  let cancel: (() => void) | undefined;

  const onCommand = (event: unknown) => {
    if (
      closed ||
      cancel ||
      child ||
      !isNativeRecord(event) ||
      event.isTrusted !== true
    )
      return;
    const target = event.target;
    const panelUI = owner.PanelUI;
    const button = getDocumentElementById(owner, "unified-extensions-button");
    if (
      !isNativeRecord(target) ||
      target.ownerDocument !== owner.document ||
      target.isConnected !== true ||
      host.isConnected === false ||
      list.anchorNode !== host ||
      target.disabled === true ||
      !isFunction(target.matches) ||
      !target.matches(ACTION) ||
      !isNativeRecord(button) ||
      !isNativeRecord(panelUI) ||
      !isFunction(panelUI.showSubView)
    )
      return;

    const original = panelUI.showSubView;
    const ownMethod = Object.hasOwn(panelUI, "showSubView");
    let command: unknown = event;
    let timer: unknown;
    const restore = () => {
      command = null;
      if (panelUI.showSubView === route) {
        if (ownMethod) panelUI.showSubView = original;
        else delete panelUI.showSubView;
      }
      if (timer !== undefined) {
        clearTimeout.call(owner, timer);
        timer = undefined;
      }
    };
    const finish = () => {
      if (cancel !== finish) return;
      restore();
      opening = false;
      cancel = undefined;
      if (closed && !child) release();
    };
    const route = (...args: unknown[]) => {
      if (!command || args[1] !== button || args[2] !== command)
        return Reflect.apply(original, panelUI, args);
      // Restore before invoking Firefox, including any reentrant opens.
      restore();
      opening = true;
      args[1] = host;
      try {
        timer = setTimeout.call(owner, finish, VIEW_TIMEOUT_MS);
        const result = Reflect.apply(original, panelUI, args);
        return Promise.resolve(result).then(
          (value) => {
            // A click-only extension cancels the view without showing a panel.
            if (host.open !== true) finish();
            return value;
          },
          (error) => {
            finish();
            throw error;
          },
        );
      } catch (error) {
        finish();
        throw error;
      }
    };
    cancel = finish;
    try {
      if (!Reflect.set(panelUI, "showSubView", route)) return finish();
      // A cancelled command may not reach the widget or bubble back. Native
      // listeners can run microtasks between capture and command dispatch.
      timer = setTimeout.call(owner, finish, 0);
    } catch (error) {
      finish();
      throw error;
    }
  };

  const unsubscribe = boundary.subscribe(
    list,
    "command",
    onCommand,
    LISTENER_OPTIONS,
  );
  return {
    listHidden() {
      unsubscribe();
      closed = true;
      if (!cancel && !child) release();
    },
    onView(panel: NativeRecord, type: unknown) {
      if (
        type === "popupshown" &&
        opening &&
        cancel &&
        panel.anchorNode === host &&
        isPanelElement(panel)
      ) {
        child = panel;
        cancel();
      } else if (type === "popuphidden" && panel === child) {
        child = undefined;
        if (closed) release();
      }
    },
    dispose() {
      unsubscribe();
      cancel?.();
      if (child) child.hidePopup();
    },
  };
}
