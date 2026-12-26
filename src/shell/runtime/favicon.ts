// SPDX-License-Identifier: MPL-2.0

// Only the tab and bookmark bridges supply these validated image sources.
export function setFaviconSource(node: HTMLImageElement, source?: string) {
  // Keep the requested value even after an error removes src. A null value
  // marks a destroyed action that must never start another request.
  let requested: string | undefined | null = source;

  function clear() {
    node.onload = null;
    node.onerror = null;
    node.hidden = true;
    node.removeAttribute("src");
  }

  function assign() {
    clear();
    if (!requested) return;
    node.onload = function loaded() {
      if (node.onload === loaded) node.hidden = false;
    };
    node.onerror = function failed() {
      if (node.onerror === failed) clear();
    };
    node.src = requested;
  }

  assign();
  return {
    update(next?: string) {
      if (requested === null || requested === next) return;
      requested = next;
      assign();
    },
    destroy() {
      requested = null;
      clear();
    },
  };
}
