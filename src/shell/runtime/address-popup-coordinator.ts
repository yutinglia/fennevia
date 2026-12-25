// SPDX-License-Identifier: MPL-2.0
import { flushSync } from "svelte";

import {
  createAddressPopupController,
  getAddressPopupCloseFocusDestination,
  type AddressPopupController,
  type AddressPopupInvocationSource,
  type AddressPopupSnapshot,
} from "../../app/address-popup";
import type { BrowserNavigationStateAdapter } from "../../app/navigation-state";
import type { BrowserTabsStateAdapter } from "../../app/tab-state";
import {
  edgeNames,
  type EdgeName,
  type EdgeShellController,
} from "../../app/edge-surfaces";
import type {
  BrowserUrlbarCoverageStateAdapter,
  UrlbarQuickAction,
} from "../../app/urlbar-coverage-state";
import type { BrowserUrlbarSuggestionsStateAdapter } from "../../app/urlbar-suggestions-state";
import {
  ADDRESS_POPUP_CLOSE_DELAY_MS,
  FRAME_ENVIRONMENT_ATTRIBUTE,
  createFrontendError,
  getFocusableOrigin,
  type EdgeMountTargets,
  type FocusableElement,
} from "./contracts";

export type AddressPopupCoordinator = Readonly<{
  closeForEnvironment: () => boolean;
  controller: AddressPopupController;
  dispose: () => boolean;
  isVisible: (snapshot?: AddressPopupSnapshot) => boolean;
  open: (source: AddressPopupInvocationSource) => boolean;
  invokeQuickAction: (action: UrlbarQuickAction) => Promise<boolean>;
  openNativeUrlbar: () => boolean;
  scheduleClose: (snapshot: AddressPopupSnapshot) => void;
}>;

export function createAddressPopupCoordinator({
  closeCustomizeSession,
  frame,
  navigation,
  onFatalError,
  overlayTarget,
  shell,
  tabs,
  targets,
  urlbarCoverage,
  urlbarSuggestions,
  view,
}: Readonly<{
  closeCustomizeSession: () => boolean;
  frame: HTMLElement;
  navigation: BrowserNavigationStateAdapter;
  onFatalError: (error: unknown) => void;
  overlayTarget: Element;
  shell: EdgeShellController;
  tabs: BrowserTabsStateAdapter;
  targets: EdgeMountTargets;
  urlbarCoverage: BrowserUrlbarCoverageStateAdapter;
  urlbarSuggestions: BrowserUrlbarSuggestionsStateAdapter;
  view: Window;
}>): AddressPopupCoordinator {
  const controller = createAddressPopupController({ navigation, tabs });
  let closeTimer: number | undefined;
  let disposed = false;
  let focusOrigin: FocusableElement | null = null;
  let originEdge: EdgeName | null = null;

  const cancelCloseTimer = (): void => {
    if (closeTimer === undefined) {
      return;
    }
    view.clearTimeout(closeTimer);
    closeTimer = undefined;
  };

  const isVisible = (snapshot?: AddressPopupSnapshot): boolean => {
    const current = snapshot ?? controller.snapshot();
    return current.phase !== "hidden" && current.phase !== "disposed";
  };

  const focusPopup = (): boolean => {
    flushSync();
    const input = overlayTarget.querySelector<FocusableElement>(
      "[data-fennevia-address-popup-input]",
    );
    if (!input) {
      throw createFrontendError("FENNEVIA_ADDRESS_POPUP_FOCUS_TARGET_MISSING");
    }
    input.focus({ preventScroll: true });
    input.select?.();
    return overlayTarget.contains(frame.ownerDocument.activeElement);
  };

  const focusSelectedContent = (): void => {
    try {
      navigation.focusContent();
    } catch (error) {
      onFatalError(error);
    }
  };

  const restoreFocus = (snapshot: AddressPopupSnapshot): void => {
    const destination = getAddressPopupCloseFocusDestination(
      snapshot,
      frame.getAttribute(FRAME_ENVIRONMENT_ATTRIBUTE) === "normal",
    );
    if (destination === "none") {
      const active = getFocusableOrigin(frame.ownerDocument.activeElement);
      if (active && overlayTarget.contains(active)) {
        active.blur?.();
      }
      return;
    }

    if (destination === "content") {
      focusSelectedContent();
      return;
    }

    const priorOrigin = focusOrigin;
    if (originEdge) {
      shell.revealProgrammatically(originEdge);
      flushSync();
    }
    if (priorOrigin?.isConnected && !overlayTarget.contains(priorOrigin)) {
      priorOrigin.focus({ preventScroll: true });
      return;
    }
    focusSelectedContent();
  };

  const completeClose = (snapshot: AddressPopupSnapshot): void => {
    cancelCloseTimer();
    if (snapshot.phase !== "closing") {
      return;
    }
    controller.completeClose();
    shell.setInteractionSuppressed(false);
    restoreFocus(snapshot);
    focusOrigin = null;
    originEdge = null;
  };

  const closeForEnvironment = (): boolean => {
    if (disposed || !isVisible()) {
      return false;
    }
    controller.requestClose("environment");
    const closingSnapshot = controller.snapshot();
    if (closingSnapshot.phase !== "closing") {
      return false;
    }
    completeClose(closingSnapshot);
    return true;
  };

  const closeForNativeHandoff = (preserveDraft: boolean): boolean => {
    if (
      disposed ||
      frame.getAttribute(FRAME_ENVIRONMENT_ATTRIBUTE) !== "normal" ||
      !isVisible()
    ) {
      return false;
    }
    if (preserveDraft) urlbarSuggestions.prepareNativeHandoff();
    else urlbarSuggestions.cancel();
    controller.requestClose("native-handoff");
    const closingSnapshot = controller.snapshot();
    if (closingSnapshot.phase !== "closing") return false;
    completeClose(closingSnapshot);
    flushSync();
    return !isVisible();
  };

  return Object.freeze({
    closeForEnvironment,
    controller,

    dispose(): boolean {
      if (disposed) {
        return false;
      }
      disposed = true;
      cancelCloseTimer();
      urlbarSuggestions.cancel();
      focusOrigin = null;
      originEdge = null;
      return controller.dispose();
    },

    isVisible,

    open(source: AddressPopupInvocationSource): boolean {
      if (
        disposed ||
        frame.getAttribute(FRAME_ENVIRONMENT_ATTRIBUTE) !== "normal"
      ) {
        return false;
      }
      try {
        const previousSnapshot = controller.snapshot();
        const wasVisible = isVisible(previousSnapshot);
        const active = getFocusableOrigin(frame.ownerDocument.activeElement);
        if (!wasVisible) {
          focusOrigin = active;
          originEdge = active
            ? (edgeNames.find((edge) => targets[edge].contains(active)) ?? null)
            : null;
        }
        cancelCloseTimer();
        urlbarCoverage.snapshot();
        controller.requestOpen(source);
        flushSync();
        if (!focusPopup()) {
          controller.requestClose("focus-failed");
          const closingSnapshot = controller.snapshot();
          if (closingSnapshot.phase === "closing") {
            completeClose(closingSnapshot);
          }
          return false;
        }
        controller.confirmOpen();
        urlbarSuggestions.query(controller.snapshot().draftValue);
        closeCustomizeSession();
        shell.setInteractionSuppressed(true);
        return true;
      } catch (error) {
        onFatalError(error);
        return false;
      }
    },

    async invokeQuickAction(action: UrlbarQuickAction): Promise<boolean> {
      if (
        disposed ||
        frame.getAttribute(FRAME_ENVIRONMENT_ATTRIBUTE) !== "normal" ||
        !isVisible() ||
        !urlbarCoverage.snapshot().snapshot.quickActions?.includes(action)
      ) {
        return false;
      }
      if (action === "copy-clean-link")
        return urlbarCoverage.invokeQuickAction(action);

      const selectedTab = () =>
        tabs.snapshot().tabs.find((tab) => tab.selected)?.id;
      const tabId = selectedTab();
      if (!tabId || !closeForNativeHandoff(false)) return false;
      const revision = controller.snapshot().revision;
      const handled = await urlbarCoverage.invokeQuickAction(action);
      // Closing for a native handoff blurs the editor. Recover only when no
      // control has taken focus and this is still the same closed session.
      if (
        !handled &&
        !disposed &&
        controller.snapshot().revision === revision
      ) {
        const doc = frame.ownerDocument;
        const active = doc.activeElement;
        if (
          doc.defaultView === view &&
          doc.hasFocus() &&
          frame.getAttribute(FRAME_ENVIRONMENT_ATTRIBUTE) === "normal" &&
          selectedTab() === tabId &&
          (!active || active === doc.body || active === doc.documentElement)
        ) {
          focusSelectedContent();
        }
      }
      return handled;
    },

    openNativeUrlbar(): boolean {
      return closeForNativeHandoff(true) && urlbarCoverage.openNativeUrlbar();
    },

    scheduleClose(snapshot: AddressPopupSnapshot): void {
      if (snapshot.phase !== "closing") {
        return;
      }
      if (snapshot.closeReason !== "native-handoff") {
        urlbarSuggestions.cancel();
      }
      if (closeTimer !== undefined) {
        return;
      }
      closeTimer = view.setTimeout(() => {
        closeTimer = undefined;
        try {
          completeClose(snapshot);
        } catch (error) {
          onFatalError(error);
        }
      }, ADDRESS_POPUP_CLOSE_DELAY_MS);
    },
  });
}
