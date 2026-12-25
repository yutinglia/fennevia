// SPDX-License-Identifier: MPL-2.0
import type { FirefoxWindowKind } from "../bridge-boundary.ts";
import type { NativeTab } from "./support.ts";

const DRAG_ID_PATTERN = /^tab-transfer-[A-Za-z0-9-]{8,128}$/u;

export type FirefoxTabDragTransfer = Readonly<{
  id: string;
  operation?: "move-group";
  isActive: () => boolean;
  movingTabs: readonly NativeTab[];
  pinned: boolean;
  sourceContextId: string;
  sourceWindowKind: FirefoxWindowKind;
  tab: NativeTab;
}>;

export type FirefoxTabDragInspection = Readonly<{
  count: number;
  id: string;
  pinned: boolean;
  source: "other-window" | "same-window";
}>;

export type FirefoxTabDragEndResolution =
  | Readonly<{ status: "active"; transfer: FirefoxTabDragTransfer }>
  | Readonly<{ status: "cancelled" | "consumed" | "missing" }>;

export type FirefoxTabDragCoordinator = Readonly<{
  begin: (transfer: Omit<FirefoxTabDragTransfer, "id">) => string;
  cancel: (id: string, sourceContextId: string) => boolean;
  cancelContext: (contextId: string) => boolean;
  consume: (id: string, adoptingContextId?: string) => boolean;
  inspect: (
    target: Readonly<{
      contextId: string;
      windowKind: FirefoxWindowKind;
    }>,
    onEnd?: (id: string) => void,
  ) => FirefoxTabDragInspection | null;
  resolve: (
    target: Readonly<{
      contextId: string;
      windowKind: FirefoxWindowKind;
    }>,
  ) => FirefoxTabDragTransfer | null;
  resolveForEnd: (
    id: string,
    sourceContextId: string,
  ) => FirefoxTabDragEndResolution;
  snapshot: () => Readonly<{
    active: boolean;
    activeId: string | null;
    completedId: string | null;
    completedOutcome: "cancelled" | "consumed" | null;
    sourceContextId: string | null;
  }>;
}>;

const createCoordinatorError = (code: string): Error => {
  const error = new Error(code);
  error.name = "FenneviaTabDragCoordinatorError";
  Object.defineProperties(error, {
    fenneviaCode: { enumerable: false, value: code },
    fenneviaPhase: { enumerable: false, value: "firefox-tab-drag" },
  });
  return error;
};

export function createFirefoxTabDragCoordinator({
  createToken,
}: Readonly<{
  createToken: () => string;
}>): FirefoxTabDragCoordinator {
  if (typeof createToken !== "function") {
    throw createCoordinatorError("FENNEVIA_TAB_DRAG_TOKEN_FACTORY_INVALID");
  }

  let active: FirefoxTabDragTransfer | null = null;
  // Only same-kind targets that inspected this transfer need a terminal signal.
  // Repeated dragovers replace the same entry instead of stacking listeners.
  const previewListeners = new Map<string, (id: string) => void>();
  let completed: Readonly<{
    id: string;
    outcome: "cancelled" | "consumed";
  }> | null = null;

  const complete = (
    transfer: FirefoxTabDragTransfer,
    outcome: "cancelled" | "consumed",
  ): void => {
    active = null;
    completed = Object.freeze({ id: transfer.id, outcome });
    const listeners = Array.from(previewListeners.values());
    previewListeners.clear();
    for (const notify of listeners) notify(transfer.id);
  };

  const requireLiveActive = (): FirefoxTabDragTransfer | null => {
    if (!active) {
      return null;
    }
    let live: boolean;
    try {
      live = active.isActive() === true;
    } catch {
      live = false;
    }
    if (!live) {
      const stale = active;
      complete(stale, "cancelled");
      return null;
    }
    return active;
  };

  const resolve = ({
    contextId,
    windowKind,
  }: Readonly<{
    contextId: string;
    windowKind: FirefoxWindowKind;
  }>): FirefoxTabDragTransfer | null => {
    const transfer = requireLiveActive();
    if (
      !transfer ||
      transfer.sourceWindowKind !== windowKind ||
      typeof contextId !== "string" ||
      contextId.length === 0
    ) {
      return null;
    }
    return transfer;
  };

  return Object.freeze({
    begin(candidate): string {
      if (
        !candidate ||
        typeof candidate !== "object" ||
        typeof candidate.sourceContextId !== "string" ||
        candidate.sourceContextId.length === 0 ||
        (candidate.sourceWindowKind !== "normal" &&
          candidate.sourceWindowKind !== "private") ||
        typeof candidate.pinned !== "boolean" ||
        typeof candidate.isActive !== "function" ||
        (candidate.operation !== undefined &&
          candidate.operation !== "move-group") ||
        !candidate.tab ||
        typeof candidate.tab !== "object" ||
        (candidate.movingTabs !== undefined &&
          (!Array.isArray(candidate.movingTabs) ||
            candidate.movingTabs.length === 0 ||
            candidate.movingTabs.length > 1000 ||
            candidate.movingTabs.some(
              (tab) => !tab || typeof tab !== "object",
            )))
      ) {
        throw createCoordinatorError("FENNEVIA_TAB_DRAG_SOURCE_INVALID");
      }
      if (requireLiveActive()) {
        throw createCoordinatorError("FENNEVIA_TAB_DRAG_ALREADY_ACTIVE");
      }
      const id = createToken();
      if (typeof id !== "string" || !DRAG_ID_PATTERN.test(id)) {
        throw createCoordinatorError("FENNEVIA_TAB_DRAG_TOKEN_INVALID");
      }
      completed = null;
      const movingTabs = Object.freeze(
        Array.isArray(candidate.movingTabs) && candidate.movingTabs.length > 0
          ? candidate.movingTabs.slice()
          : [candidate.tab],
      );
      active = Object.freeze({ id, ...candidate, movingTabs });
      return id;
    },

    cancel(id: string, sourceContextId: string): boolean {
      const transfer = requireLiveActive();
      if (
        !transfer ||
        transfer.id !== id ||
        transfer.sourceContextId !== sourceContextId
      ) {
        return false;
      }
      complete(transfer, "cancelled");
      return true;
    },

    cancelContext(contextId: string): boolean {
      previewListeners.delete(contextId);
      const transfer = active;
      if (!transfer || transfer.sourceContextId !== contextId) {
        return false;
      }
      complete(transfer, "cancelled");
      return true;
    },

    consume(id: string, adoptingContextId?: string): boolean {
      const transfer = active;
      if (!transfer || transfer.id !== id) {
        return false;
      }
      // The accepting strip owns its drop cleanup and post-drop pointer hold.
      if (adoptingContextId) previewListeners.delete(adoptingContextId);
      complete(transfer, "consumed");
      return true;
    },

    inspect(target, onEnd): FirefoxTabDragInspection | null {
      const transfer = resolve(target);
      if (!transfer) return null;
      const local = transfer.sourceContextId === target.contextId;
      if (!local && onEnd) previewListeners.set(target.contextId, onEnd);
      return Object.freeze({
        // Across windows a group is one draggable unit. Its membership
        // stays in the native transfer until Firefox accepts the drop.
        count:
          !local && transfer.operation === "move-group"
            ? 1
            : transfer.movingTabs.length,
        id: transfer.id,
        pinned: transfer.pinned,
        source: local ? "same-window" : "other-window",
      });
    },

    resolve,

    resolveForEnd(
      id: string,
      sourceContextId: string,
    ): FirefoxTabDragEndResolution {
      const transfer = requireLiveActive();
      if (transfer?.id === id && transfer.sourceContextId === sourceContextId) {
        return Object.freeze({ status: "active", transfer });
      }
      if (completed?.id === id) {
        return Object.freeze({ status: completed.outcome });
      }
      return Object.freeze({ status: "missing" });
    },

    snapshot() {
      return Object.freeze({
        active: active !== null,
        activeId: active?.id ?? null,
        completedId: completed?.id ?? null,
        completedOutcome: completed?.outcome ?? null,
        sourceContextId: active?.sourceContextId ?? null,
      });
    },
  });
}
