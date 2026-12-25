// SPDX-License-Identifier: MPL-2.0
import type { BrowserTabsStateAdapter } from "../../../app/tab-state.ts";

export function createTabPreviewControls(
  options: Readonly<{
    tabs: Pick<BrowserTabsStateAdapter, "previewTab" | "stopPreview">;
    setPreviewTabId: (id: string | null) => void;
    onFatalError: (error: unknown) => void;
  }>,
) {
  const buttons = new WeakMap<
    EventTarget,
    { node: HTMLButtonElement; id: string }
  >();
  let active: HTMLButtonElement | undefined;

  function stop(): boolean {
    if (!active) return true;
    const host = active;
    active = undefined;
    try {
      options.tabs.stopPreview(host);
      return true;
    } catch (error) {
      options.onFatalError(error);
      return false;
    } finally {
      options.setPreviewTabId(null);
    }
  }

  function registerTabButton(node: HTMLButtonElement, id: string) {
    const button = { node, id };
    buttons.set(node, button);
    return {
      update(next: string) {
        if (button.id === next) return;
        if (active === node) stop();
        button.id = next;
      },
      destroy() {
        buttons.delete(node);
        if (active === node) stop();
      },
    };
  }

  function enter(event: PointerEvent | FocusEvent) {
    if (!event.isTrusted || !event.target) return;
    const button = buttons.get(event.target);
    if (!button || active === button.node) return;
    const { node, id } = button;
    if (
      "pointerType" in event
        ? event.pointerType !== "mouse" || event.buttons !== 0
        : !node.matches(":focus-visible")
    )
      return;

    if (!stop()) return;
    try {
      if (options.tabs.previewTab(id, node)) {
        active = node;
        options.setPreviewTabId(id);
      }
    } catch (error) {
      options.onFatalError(error);
    }
  }

  function leave(event: Event) {
    if (event.target === active) stop();
  }

  function attach(strip: HTMLElement) {
    const view = strip.ownerDocument.defaultView;
    const capture = { capture: true };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") stop();
    };
    // enter/leave do not bubble. Only the registered button itself owns a preview.
    strip.addEventListener("pointerenter", enter, capture);
    strip.addEventListener("pointerleave", leave, capture);
    strip.addEventListener("focus", enter, capture);
    strip.addEventListener("blur", leave, capture);
    // A mouse preview can be visible while keyboard focus is outside the strip.
    view?.addEventListener("keydown", onKeyDown, capture);
    view?.addEventListener("pointerdown", stop, capture);
    view?.addEventListener("dragstart", stop, capture);
    view?.addEventListener("blur", stop);
    return () => {
      strip.removeEventListener("pointerenter", enter, capture);
      strip.removeEventListener("pointerleave", leave, capture);
      strip.removeEventListener("focus", enter, capture);
      strip.removeEventListener("blur", leave, capture);
      view?.removeEventListener("keydown", onKeyDown, capture);
      view?.removeEventListener("pointerdown", stop, capture);
      view?.removeEventListener("dragstart", stop, capture);
      view?.removeEventListener("blur", stop);
      stop();
    };
  }

  return { attach, registerTabButton, stop };
}
