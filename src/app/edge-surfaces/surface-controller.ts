// SPDX-License-Identifier: MPL-2.0

import {
  edgeNames,
  edgeSurfaceTiming,
  holdNames,
  pointerExitLocations,
} from "./contracts.ts";
import type {
  EdgeName,
  PointerExitLocation,
  EdgeSurfacePhase,
  EdgeSurfaceSnapshot,
  EdgeSurfaceController,
  TimerHandle,
  Scheduler,
  ControllerOptions,
  HoldName,
  PopupOwner,
} from "./contracts.ts";

const defaultScheduler: Scheduler = Object.freeze({
  clearTimeout(handle) {
    globalThis.clearTimeout(handle as ReturnType<typeof globalThis.setTimeout>);
  },
  setTimeout(callback, delayMs) {
    return globalThis.setTimeout(callback, delayMs);
  },
});

export function createEdgeSurfaceError(code: string): Error {
  const error = new Error(code);
  error.name = "FenneviaEdgeSurfaceError";
  Object.defineProperties(error, {
    fenneviaCode: { enumerable: false, value: code },
    fenneviaPhase: { enumerable: false, value: "edge-surface-controller" },
  });
  return error;
}

export function isEdgeName(value: unknown): value is EdgeName {
  return edgeNames.includes(value as EdgeName);
}

function validateDelay(value: number, maximum: number, code: string): void {
  if (!Number.isInteger(value) || value < 1 || value > maximum) {
    throw createEdgeSurfaceError(code);
  }
}

function isPointerExitLocation(value: unknown): value is PointerExitLocation {
  return pointerExitLocations.includes(value as PointerExitLocation);
}

function createHolds(): Record<HoldName, boolean> {
  return {
    focus: false,
    keyboard: false,
    pointer: false,
    popup: false,
    programmatic: false,
  };
}

function hasHold(holds: Record<HoldName, boolean>): boolean {
  return holdNames.some((name) => holds[name]);
}

function phaseFromState({
  disposed,
  enabled,
  holds,
  hidePending,
  visible,
}: Readonly<{
  disposed: boolean;
  enabled: boolean;
  hidePending: boolean;
  holds: Record<HoldName, boolean>;
  visible: boolean;
}>): EdgeSurfacePhase {
  if (disposed) {
    return "disposed";
  }
  if (!enabled) {
    return "disabled";
  }
  if (!visible) {
    return "hidden";
  }
  if (hidePending) {
    return "pending-hide";
  }
  if (holds.popup) {
    return "popup-held";
  }
  if (holds.focus) {
    return "focus-held";
  }
  if (holds.keyboard) {
    return "keyboard-held";
  }
  if (holds.pointer) {
    return "pointer-revealed";
  }
  if (holds.programmatic) {
    return "programmatic-revealed";
  }
  return "hidden";
}

export function createEdgeSurfaceController(
  edge: EdgeName,
  {
    hideDelayMs = edgeSurfaceTiming.hideDelayMs,
    onError = () => {},
    scheduler = defaultScheduler,
    windowLeaveHideDelayMs = edgeSurfaceTiming.windowLeaveHideDelayMs,
  }: ControllerOptions = {},
): EdgeSurfaceController {
  if (!isEdgeName(edge)) {
    throw createEdgeSurfaceError("FENNEVIA_EDGE_NAME_INVALID");
  }
  validateDelay(
    hideDelayMs,
    edgeSurfaceTiming.maximumProgrammaticRevealMs,
    "FENNEVIA_EDGE_HIDE_DELAY_INVALID",
  );
  validateDelay(
    windowLeaveHideDelayMs,
    edgeSurfaceTiming.maximumProgrammaticRevealMs,
    "FENNEVIA_EDGE_WINDOW_LEAVE_HIDE_DELAY_INVALID",
  );
  if (
    typeof scheduler?.setTimeout !== "function" ||
    typeof scheduler?.clearTimeout !== "function" ||
    typeof onError !== "function"
  ) {
    throw createEdgeSurfaceError("FENNEVIA_EDGE_CONTROLLER_OPTIONS_INVALID");
  }

  const holds = createHolds();
  const popupOwners = new Set<PopupOwner>();
  const listeners = new Set<(snapshot: EdgeSurfaceSnapshot) => void>();
  let disposed = false;
  let enabled = true;
  let currentHideDelayMs = hideDelayMs;
  let currentWindowLeaveHideDelayMs = windowLeaveHideDelayMs;
  let hideTimer: TimerHandle | undefined;
  let pendingHideLocation: PointerExitLocation | undefined;
  let programmaticTimer: TimerHandle | undefined;
  let revision = 0;
  let visible = false;

  const snapshot = (): EdgeSurfaceSnapshot =>
    Object.freeze({
      edge,
      enabled,
      holds: Object.freeze({ ...holds }),
      phase: phaseFromState({
        disposed,
        enabled,
        hidePending: hideTimer !== undefined,
        holds,
        visible,
      }),
      revision,
      visible,
    });

  const reportError = (error: unknown): void => {
    try {
      onError(error);
    } catch {
      // The caller's fatal-error boundary owns reporting. A reporting failure
      // cannot be allowed to create an unbounded timer exception loop.
    }
  };

  const publish = (): void => {
    revision += 1;
    const current = snapshot();
    for (const listener of Array.from(listeners)) {
      try {
        listener(current);
      } catch (error) {
        reportError(error);
      }
    }
  };

  const clearHideTimer = (): boolean => {
    if (hideTimer === undefined) {
      return false;
    }
    const timer = hideTimer;
    hideTimer = undefined;
    pendingHideLocation = undefined;
    scheduler.clearTimeout(timer);
    return true;
  };

  const clearProgrammaticTimer = (): boolean => {
    if (programmaticTimer === undefined) {
      return false;
    }
    const timer = programmaticTimer;
    programmaticTimer = undefined;
    scheduler.clearTimeout(timer);
    return true;
  };

  const requireUsable = (): void => {
    if (disposed) {
      throw createEdgeSurfaceError("FENNEVIA_EDGE_CONTROLLER_DISPOSED");
    }
  };

  const hideNow = (): boolean => {
    const changed = clearHideTimer() || visible;
    visible = false;
    if (changed) {
      publish();
    }
    return changed;
  };

  const scheduleHide = (
    location: PointerExitLocation = "inside-window",
  ): boolean => {
    if (!enabled || disposed || hasHold(holds) || !visible) {
      return false;
    }
    if (hideTimer !== undefined) {
      return false;
    }
    pendingHideLocation = location;
    const delayMs =
      location === "outside-window"
        ? currentWindowLeaveHideDelayMs
        : currentHideDelayMs;
    hideTimer = scheduler.setTimeout(() => {
      hideTimer = undefined;
      pendingHideLocation = undefined;
      if (!disposed && enabled && !hasHold(holds) && visible) {
        visible = false;
        publish();
      }
    }, delayMs);
    publish();
    return true;
  };

  const setHold = (
    name: HoldName,
    held: boolean,
    releaseLocation: PointerExitLocation = "inside-window",
  ): boolean => {
    requireUsable();
    if (!enabled && held) {
      return false;
    }
    if (holds[name] === held) {
      return false;
    }

    holds[name] = held;
    if (held) {
      clearHideTimer();
      visible = true;
      publish();
    } else if (hasHold(holds)) {
      publish();
    } else {
      scheduleHide(releaseLocation);
    }
    return true;
  };

  const controller: EdgeSurfaceController = Object.freeze({
    dismiss() {
      requireUsable();
      let changed = clearProgrammaticTimer();
      for (const name of [
        "focus",
        "keyboard",
        "pointer",
        "programmatic",
      ] as const) {
        changed = holds[name] || changed;
        holds[name] = false;
      }
      if (holds.popup) {
        if (changed) {
          publish();
        }
        return changed;
      }
      return hideNow() || changed;
    },

    dispose() {
      if (disposed) {
        return false;
      }
      clearHideTimer();
      clearProgrammaticTimer();
      popupOwners.clear();
      for (const name of holdNames) {
        holds[name] = false;
      }
      enabled = false;
      visible = false;
      disposed = true;
      publish();
      listeners.clear();
      return true;
    },

    releaseKeyboard() {
      return setHold("keyboard", false);
    },

    revealFromKeyboard() {
      return setHold("keyboard", true);
    },

    revealProgrammatically(
      durationMs = edgeSurfaceTiming.defaultProgrammaticRevealMs,
    ) {
      requireUsable();
      validateDelay(
        durationMs,
        edgeSurfaceTiming.maximumProgrammaticRevealMs,
        "FENNEVIA_EDGE_PROGRAMMATIC_DURATION_INVALID",
      );
      if (!enabled) {
        return false;
      }
      clearProgrammaticTimer();
      const changed = setHold("programmatic", true);
      programmaticTimer = scheduler.setTimeout(() => {
        programmaticTimer = undefined;
        try {
          setHold("programmatic", false);
        } catch (error) {
          reportError(error);
        }
      }, durationMs);
      return changed;
    },

    setEnabled(nextEnabled) {
      requireUsable();
      if (enabled === nextEnabled) {
        return false;
      }
      enabled = nextEnabled;
      clearHideTimer();
      clearProgrammaticTimer();
      popupOwners.clear();
      for (const name of holdNames) {
        holds[name] = false;
      }
      visible = false;
      publish();
      return true;
    },

    setFocusHeld(held) {
      return setHold("focus", held);
    },

    setHideDelayMs(delayMs) {
      requireUsable();
      validateDelay(
        delayMs,
        edgeSurfaceTiming.maximumProgrammaticRevealMs,
        "FENNEVIA_EDGE_HIDE_DELAY_INVALID",
      );
      if (currentHideDelayMs === delayMs) {
        return false;
      }
      currentHideDelayMs = delayMs;
      if (hideTimer !== undefined && pendingHideLocation === "inside-window") {
        clearHideTimer();
        scheduleHide("inside-window");
      }
      return true;
    },

    setPointerHeld(held, releaseLocation = "inside-window") {
      if (!isPointerExitLocation(releaseLocation)) {
        throw createEdgeSurfaceError(
          "FENNEVIA_EDGE_POINTER_EXIT_LOCATION_INVALID",
        );
      }
      if (
        !held &&
        !holds.pointer &&
        hideTimer !== undefined &&
        pendingHideLocation !== releaseLocation
      ) {
        clearHideTimer();
        return scheduleHide(releaseLocation);
      }
      return setHold("pointer", held, releaseLocation);
    },

    setPopupHeld(held, owner = "panel") {
      requireUsable();
      if (held) {
        if (!enabled) return false;
        popupOwners.add(owner);
      } else {
        popupOwners.delete(owner);
      }
      return setHold("popup", popupOwners.size > 0);
    },

    setWindowLeaveHideDelayMs(delayMs) {
      requireUsable();
      validateDelay(
        delayMs,
        edgeSurfaceTiming.maximumProgrammaticRevealMs,
        "FENNEVIA_EDGE_WINDOW_LEAVE_HIDE_DELAY_INVALID",
      );
      if (currentWindowLeaveHideDelayMs === delayMs) {
        return false;
      }
      currentWindowLeaveHideDelayMs = delayMs;
      if (hideTimer !== undefined && pendingHideLocation === "outside-window") {
        clearHideTimer();
        scheduleHide("outside-window");
      }
      return true;
    },

    snapshot,

    subscribe(listener) {
      requireUsable();
      if (typeof listener !== "function") {
        throw createEdgeSurfaceError("FENNEVIA_EDGE_LISTENER_INVALID");
      }
      listeners.add(listener);
      let subscribed = true;
      return () => {
        if (!subscribed) {
          return false;
        }
        subscribed = false;
        listeners.delete(listener);
        return true;
      };
    },
  });

  return controller;
}
