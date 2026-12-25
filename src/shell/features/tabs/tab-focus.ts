// SPDX-License-Identifier: MPL-2.0
import { tick } from "svelte";
import { resolveRovingTabId } from "../../../app/tab-strip.ts";
import type { TabSnapshot } from "../../../app/tab-state.ts";

const closeFocusRetryDelayMs = 200;

export function createTabFocus(
  options: Readonly<{
    root: () => HTMLElement | undefined;
    tabs: () => readonly TabSnapshot[];
    setRoving: (id: string | null) => void;
    releaseHolds: () => void;
    reportAsyncError: (work: Promise<void>) => void;
  }>,
) {
  const buttons = new Map<string, HTMLButtonElement>();
  let retry: { id: number; view: Window } | undefined;
  let disposed = false;

  function registerTabButton(node: HTMLButtonElement, tabId: string) {
    buttons.set(tabId, node);
    // A tab can move between pinned and regular lists during one flush.
    const destroy = () => {
      if (buttons.get(tabId) === node) buttons.delete(tabId);
    };
    return {
      destroy,
      update(next: string) {
        destroy();
        tabId = next;
        buttons.set(next, node);
      },
    };
  }

  function scrollTab(tabId: string | undefined, focus = false) {
    const button = tabId ? buttons.get(tabId) : undefined;
    if (!button?.isConnected) return;
    if (focus) button.focus({ preventScroll: true });
    button.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  async function focusTab(tabId: string | null) {
    if (!tabId || disposed) return;
    options.setRoving(tabId);
    await tick();
    scrollTab(tabId, true);
  }

  function hasTabFocus(tabId: string): boolean {
    const button = buttons.get(tabId);
    if (!button) return false;
    const active = button.ownerDocument.activeElement;
    return (
      active === button ||
      Boolean(button.closest("[data-fennevia-tab-item]")?.contains(active))
    );
  }

  function cancelDelayedFocus() {
    const timer = retry;
    retry = undefined;
    if (timer) timer.view.clearTimeout(timer.id);
  }

  function releaseSurfaceFocus() {
    if (disposed || retry) return;
    const root = options.root();
    if (root?.contains(root.ownerDocument.activeElement ?? null)) return;
    options.releaseHolds();
    options.setRoving(resolveRovingTabId(options.tabs()));
  }

  function restoreFocusAfterClose(tabId: string | null) {
    if (disposed) return;
    cancelDelayedFocus();
    options.reportAsyncError(focusTab(tabId));
    const view = options.root()?.ownerDocument.defaultView;
    if (!view || !tabId) return;

    // Firefox may reconcile the selected tab after Svelte's first flush.
    const timer = { id: 0, view };
    timer.id = view.setTimeout(() => {
      if (retry !== timer) return;
      retry = undefined;
      options.reportAsyncError(
        focusTab(resolveRovingTabId(options.tabs(), tabId)).then(
          releaseSurfaceFocus,
        ),
      );
    }, closeFocusRetryDelayMs);
    retry = timer;
  }

  function dispose() {
    disposed = true;
    cancelDelayedFocus();
    buttons.clear();
  }

  return {
    registerTabButton,
    hasTabFocus,
    focusTab,
    scrollTab,
    cancelDelayedFocus,
    releaseSurfaceFocus,
    restoreFocusAfterClose,
    dispose,
  };
}
