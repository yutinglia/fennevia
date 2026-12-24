// SPDX-License-Identifier: MPL-2.0
import type { EdgeName, EdgeShellController } from "../../app/edge-surfaces.ts";
import type { BrowserToolbarWidgetsStateAdapter } from "../../app/toolbar-widgets-state.ts";

// A widget invocation can close the previous popup before showing its own.
// The bridge publishes "shown" before resolving an open. A toggle can also
// resolve true, but publishes only a close for the previous invocation.
export async function invokeToolbarWidget(
  shell: EdgeShellController,
  edge: EdgeName,
  widgets: BrowserToolbarWidgetsStateAdapter,
  handle: string,
  host: unknown,
  event: MouseEvent,
): Promise<void> {
  const owner = Symbol();
  let shown = false;
  let opened = false;
  const release = () => {
    unsubscribe();
    if (!shell.snapshot().disposed) shell.setPopupHeld(edge, false, owner);
  };
  const unsubscribe = widgets.subscribePopup((open, popupHandle) => {
    if (popupHandle !== handle) return;
    if (open) shown = true;
    else if (shown) release();
  });
  try {
    shell.setPopupHeld(edge, true, owner);
    opened = await widgets.invoke(handle, host, event);
  } finally {
    if (!shown || !opened) release();
  }
}
