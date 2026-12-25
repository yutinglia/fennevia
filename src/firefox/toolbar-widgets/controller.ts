// SPDX-License-Identifier: MPL-2.0
import { createToolbarWidgetPopupActions } from "./popup-actions.ts";
import { createToolbarSnapshots } from "./snapshots.ts";
import { editLayout } from "./layout-edit.ts";
import {
  createNativeSettingsStore,
  SettingsNativeUnavailable,
} from "../settings/native.ts";
import {
  applyLayoutTransaction,
  SettingsRollbackError,
} from "../settings/transaction.ts";
import { createSettingsTransfer } from "../settings/transfer.ts";
import {
  copyShellPanelConfigSnapshot,
  copyToolbarWidgetsEditOperation,
  createDefaultShellPanelConfig,
  createDefaultToolbarStyle,
  type BrowserToolbarWidgetsBridge,
  type ShellPanelConfigSnapshot,
  type ToolbarWidgetsEditOperation,
  type ToolbarWidgetsPopupEvent,
  type ToolbarWidgetsSnapshot,
  type ToolbarWidgetsStateEvent,
  type ToolbarZoneName,
} from "../../app/toolbar-widgets-state.ts";
import {
  parseCustomizeLayout,
  parseCustomizePanels,
  parseCustomizeStyle,
  serializeCustomizePanels,
  serializeCustomizeStyle,
  type CustomizeLayout,
  type CustomizePanels,
  type CustomizeStyle,
} from "../customize-model.ts";
import {
  createDefaultComposableCustomizeLayout,
  hasAccessibleComposableCustomize,
  migrateCustomizeLayoutV1,
  parseComposableCustomizeLayout,
  serializeComposableCustomizeLayout,
  type ComposableCustomizeLayout,
} from "../customize-layout.ts";
import {
  isFirefoxBridgeError,
  type FirefoxBridgeBoundary,
  type FirefoxCapabilitySnapshot,
} from "../bridge-boundary.ts";
import {
  LAYOUT_PREF,
  PANELS_PREF,
  STYLE_PREF,
  CUSTOMIZE_PREF_DOMAIN,
  LISTENER_OPTIONS,
  isNativeRecord,
  isFunction,
  readCustomizableUi,
  readPrefs,
  readStringPref,
  evaluateToolbarWidgetCapabilities,
  createToolbarWidgetsError,
  type NativeRecord,
  type NativePrefs,
} from "./support.ts";

function isComposableLayoutError(error: unknown): error is Error {
  if (
    !(error instanceof Error) ||
    error.name !== "FenneviaComposableLayoutError"
  ) {
    return false;
  }
  return (
    Reflect.get(error, "fenneviaPhase") === "customize-layout" &&
    typeof Reflect.get(error, "fenneviaCode") === "string"
  );
}

export type FirefoxToolbarWidgetsBridgeController = Readonly<{
  assertRequiredCapabilities: () => readonly FirefoxCapabilitySnapshot[];
  dispose: () => boolean;
  refresh: () => boolean;
  snapshot: () => Readonly<{
    disposed: boolean;
    pendingActionCount: number;
    revision: number;
    widgetCount: number;
  }>;
  toolbarWidgets: BrowserToolbarWidgetsBridge;
}>;

export function createFirefoxToolbarWidgetsBridge({
  activateSidebar,
  boundary,
  frame,
  onFatalError,
  window,
}: Readonly<{
  activateSidebar?: (activate: () => void) => Promise<void>;
  boundary: FirefoxBridgeBoundary;
  frame: unknown;
  onFatalError?: (error: unknown) => void;
  window: unknown;
}>): FirefoxToolbarWidgetsBridgeController {
  boundary.assertOwnsWindow(window);
  if (
    !isNativeRecord(window) ||
    !isNativeRecord(frame) ||
    typeof frame.contains !== "function"
  ) {
    throw createToolbarWidgetsError(
      boundary,
      "FENNEVIA_FIREFOX_TOOLBAR_WIDGETS_OPTIONS_INVALID",
      "firefox-toolbar-widgets-create",
      "window",
    );
  }

  const frameContains = (node: unknown): boolean =>
    Reflect.apply(frame.contains as (...args: unknown[]) => unknown, frame, [
      node,
    ]) === true;

  let nativeWindow: NativeRecord | null = window;
  let disposed = false;
  let pendingActionCount = 0;
  let unmigratedLayout: CustomizeLayout | null = null;
  let persistedLayout: ComposableCustomizeLayout | null = null;
  let persistedPanels: CustomizePanels | null = null;
  let persistedStyle: CustomizeStyle = createDefaultToolbarStyle();
  const listenerDisposers: (() => void)[] = [];
  const snapshotListeners = new Set<
    (event: ToolbarWidgetsStateEvent) => void
  >();
  const popupListeners = new Set<(event: ToolbarWidgetsPopupEvent) => void>();
  const registry = boundary.createHandleRegistry<object>("toolbar-widget");

  const requireWindow = (): NativeRecord => {
    if (disposed || !nativeWindow) {
      throw createToolbarWidgetsError(
        boundary,
        "FENNEVIA_FIREFOX_TOOLBAR_WIDGETS_DISPOSED",
        "firefox-toolbar-widgets-access",
        "window",
      );
    }
    return nativeWindow;
  };

  const assertRequiredCapabilities =
    (): readonly FirefoxCapabilitySnapshot[] => {
      const evaluations = evaluateToolbarWidgetCapabilities(requireWindow());
      const missing = evaluations.find(
        (evaluation) =>
          evaluation.snapshot.requirement === "required" &&
          !evaluation.snapshot.available,
      );
      if (missing) {
        throw createToolbarWidgetsError(
          boundary,
          "FENNEVIA_FIREFOX_TOOLBAR_WIDGETS_CAPABILITY_MISSING",
          "firefox-toolbar-widgets-capability",
          missing.snapshot.symbol,
          missing.cause,
        );
      }
      return Object.freeze(
        evaluations.map((evaluation) => evaluation.snapshot),
      );
    };

  const requireProjectHost = (host: unknown): NativeRecord => {
    const ownerWindow = requireWindow();
    if (
      !isNativeRecord(host) ||
      !isFunction(host.getBoundingClientRect) ||
      host.ownerDocument !== ownerWindow.document ||
      frameContains(host) !== true
    ) {
      throw createToolbarWidgetsError(
        boundary,
        "FENNEVIA_FIREFOX_TOOLBAR_WIDGETS_HOST_INVALID",
        "firefox-toolbar-widgets-action",
        "toolbar-widgets.host",
      );
    }
    return host;
  };

  const popupActions = createToolbarWidgetPopupActions({
    activateSidebar,
    boundary,
    getWindowOrNull: () => nativeWindow,
    isDisposed: () => disposed,
    onActionDelta(delta) {
      pendingActionCount += delta;
    },
    popupListeners,
    registry,
    requireProjectHost,
    requireWindow,
  });
  const { onPopupHidden, onPopupShown } = popupActions;

  const resolveComposableLayout = (): ComposableCustomizeLayout =>
    persistedLayout ??
    createDefaultComposableCustomizeLayout(persistedPanels?.sidePanelLayout);

  const snapshots = createToolbarSnapshots({
    boundary,
    registry,
    requireWindow,
    listeners: snapshotListeners,
    readSettings: () => ({
      layout: resolveComposableLayout(),
      layoutState: unmigratedLayout
        ? "reset-required"
        : persistedLayout
          ? "customized"
          : "default",
      panels: persistedPanels,
      style: persistedStyle,
    }),
  });
  const { scheduleRefresh } = snapshots;

  const customizableUiListener = Object.freeze({
    onAreaReset: scheduleRefresh,
    onCustomizeEnd: scheduleRefresh,
    onWidgetAdded: scheduleRefresh,
    onWidgetCreated: scheduleRefresh,
    onWidgetDestroyed: scheduleRefresh,
    onWidgetInstanceRemoved: scheduleRefresh,
    onWidgetMoved: scheduleRefresh,
    onWidgetOverflow: scheduleRefresh,
    onWidgetRemoved: scheduleRefresh,
    onWidgetReset: scheduleRefresh,
    onWidgetUndoMove: scheduleRefresh,
    onWidgetUnderflow: scheduleRefresh,
  });

  const loadPersistedState = (): void => {
    const prefs = readPrefs(requireWindow());
    const read = (name: string) => (prefs ? readStringPref(prefs, name) : "");
    const serializedLayout = read(LAYOUT_PREF);
    persistedPanels = parseCustomizePanels(read(PANELS_PREF));
    persistedStyle =
      parseCustomizeStyle(read(STYLE_PREF)) ?? createDefaultToolbarStyle();
    persistedLayout = parseComposableCustomizeLayout(serializedLayout);
    unmigratedLayout = null;
    if (persistedLayout || !serializedLayout) return;
    const legacy = parseCustomizeLayout(serializedLayout);
    if (!legacy) return;
    try {
      const migrated = migrateCustomizeLayoutV1(
        legacy,
        persistedPanels?.sidePanelLayout ?? "tabs-left",
      );
      serializeComposableCustomizeLayout(migrated);
      persistedLayout = migrated;
    } catch (error) {
      if (!isComposableLayoutError(error)) throw error;
      // A valid v1 file can exceed the v2 total-node or serialized-size limit.
      // Show the default tree, but preserve the original until explicit reset.
      unmigratedLayout = legacy;
    }
  };

  const prefObserver = Object.freeze({
    observe: () => {
      if (disposed) {
        return;
      }
      loadPersistedState();
      scheduleRefresh();
    },
  });

  const requirePrefsForEdit = (): NativePrefs => {
    const prefs = readPrefs(requireWindow());
    if (!prefs) {
      throw createToolbarWidgetsError(
        boundary,
        "FENNEVIA_FIREFOX_TOOLBAR_WIDGETS_EDIT_UNAVAILABLE",
        "firefox-toolbar-widgets-edit",
        "window.Services.prefs",
      );
    }
    return prefs;
  };

  const enabledPanelMap = (
    panels: ShellPanelConfigSnapshot,
  ): Readonly<Record<ToolbarZoneName, boolean>> =>
    Object.freeze({
      bottom: panels.bottomPanelEnabled,
      left: panels.leftPanelEnabled,
      right: panels.rightPanelEnabled,
      top: true,
    });

  const edit = async (
    operation: ToolbarWidgetsEditOperation,
  ): Promise<boolean> => {
    requireWindow();
    const editError = (
      reason:
        | "INVALID"
        | "UNAVAILABLE"
        | "STALE"
        | "FAILED"
        | "ROLLBACK_FAILED",
      symbol: string,
      cause?: unknown,
    ) =>
      createToolbarWidgetsError(
        boundary,
        "FENNEVIA_FIREFOX_TOOLBAR_WIDGETS_EDIT_" + reason,
        "firefox-toolbar-widgets-edit",
        symbol,
        cause,
      );
    let validated: ToolbarWidgetsEditOperation;
    try {
      validated = copyToolbarWidgetsEditOperation(operation);
    } catch (error) {
      throw editError("INVALID", "toolbar-widgets.edit", error);
    }
    // Preference observers load the new tree synchronously, while publication
    // is coalesced. Never resolve a path against an unpublished revision.
    snapshots.flushPending();
    pendingActionCount += 1;
    try {
      const prefs = requirePrefsForEdit();
      const base = resolveComposableLayout();
      if (validated.type === "set-style") {
        prefs.setStringPref(
          STYLE_PREF,
          serializeCustomizeStyle({ ...persistedStyle, ...validated.style }),
        );
      } else if (validated.type === "reset-style") {
        prefs.clearUserPref(STYLE_PREF);
      } else if (validated.type === "reset-panels") {
        prefs.clearUserPref(PANELS_PREF);
      } else if (validated.type === "set-panels") {
        const panels = copyShellPanelConfigSnapshot({
          ...(persistedPanels ?? createDefaultShellPanelConfig()),
          ...validated.panels,
        });
        if (!readCustomizableUi(requireWindow()))
          throw editError("UNAVAILABLE", "window.CustomizableUI");
        if (!hasAccessibleComposableCustomize(base, enabledPanelMap(panels))) {
          throw editError("INVALID", "toolbar-widgets.customize-access");
        }
        prefs.setStringPref(PANELS_PREF, serializeCustomizePanels(panels));
      } else {
        if (validated.revision !== snapshots.revision)
          throw editError("STALE", "toolbar-widgets.edit-revision");
        if (unmigratedLayout && validated.type !== "reset-layout") {
          throw editError("UNAVAILABLE", "toolbar-widgets.legacy-layout");
        }
        let next: ComposableCustomizeLayout | null;
        try {
          next = editLayout(base, validated, snapshots.paletteTargets);
        } catch (error) {
          throw editError(
            "INVALID",
            "toolbar-widgets.composable-layout",
            error,
          );
        }
        if (
          next &&
          !hasAccessibleComposableCustomize(
            next,
            enabledPanelMap(persistedPanels ?? createDefaultShellPanelConfig()),
          )
        ) {
          throw editError("INVALID", "toolbar-widgets.customize-access");
        }
        applyLayoutTransaction(
          createNativeSettingsStore(requireWindow()),
          next,
          unmigratedLayout
            ? { ...base, adopted: [...new Set(unmigratedLayout.adopted)] }
            : base,
        );
      }
      snapshots.publish();
      return true;
    } catch (error) {
      if (isFirefoxBridgeError(error)) throw error;
      if (error instanceof SettingsNativeUnavailable)
        throw editError("UNAVAILABLE", "window.CustomizableUI", error);
      if (isComposableLayoutError(error))
        throw editError("INVALID", "toolbar-widgets.composable-layout", error);
      if (error instanceof SettingsRollbackError) {
        const failure = editError(
          "ROLLBACK_FAILED",
          "toolbar-widgets.rollback",
          error,
        );
        onFatalError?.(failure);
        throw failure;
      }
      throw editError("FAILED", "toolbar-widgets.edit", error);
    } finally {
      pendingActionCount -= 1;
    }
  };

  const settingsTransfer = createSettingsTransfer({
    getWindow: requireWindow,
    getSettings: () => {
      if (unmigratedLayout) throw new SettingsNativeUnavailable();
      return {
        layout: resolveComposableLayout(),
        style: persistedStyle,
        panels: persistedPanels ?? createDefaultShellPanelConfig(),
      };
    },
    onChanged: () => {
      loadPersistedState();
      snapshots.publish();
    },
  });

  function subscribe<T>(
    listeners: Set<(event: T) => void>,
    listener: (event: T) => void,
  ) {
    requireWindow();
    if (typeof listener !== "function") {
      throw createToolbarWidgetsError(
        boundary,
        "FENNEVIA_FIREFOX_TOOLBAR_WIDGETS_LISTENER_INVALID",
        "firefox-toolbar-widgets-subscribe",
        "toolbar-widgets.subscribe",
      );
    }
    listeners.add(listener);
    let subscribed = true;
    return Object.freeze(() => {
      if (!subscribed) return false;
      subscribed = false;
      listeners.delete(listener);
      return true;
    });
  }

  const publicBridge: BrowserToolbarWidgetsBridge = Object.freeze({
    transferSettings: settingsTransfer.transfer,
    edit,
    async invoke(handle: string, host: unknown, triggerEvent?: unknown) {
      // A queued Firefox change can revoke this handle before the next tick.
      snapshots.flushPending();
      return popupActions.invoke(handle, host, triggerEvent);
    },
    snapshot(): ToolbarWidgetsSnapshot {
      requireWindow();
      return snapshots.snapshot;
    },
    subscribe: (listener: (event: ToolbarWidgetsStateEvent) => void) =>
      subscribe(snapshotListeners, listener),
    subscribePopup: (listener: (event: ToolbarWidgetsPopupEvent) => void) =>
      subscribe(popupListeners, listener),
  });

  const dispose = (): boolean => {
    if (disposed) return false;
    disposed = true;
    let firstError: unknown;
    for (const cleanup of [
      settingsTransfer.dispose,
      popupActions.dispose,
      snapshots.dispose,
      ...listenerDisposers.reverse(),
      registry.dispose,
    ]) {
      try {
        cleanup?.();
      } catch (error) {
        firstError ??= error;
      }
    }
    listenerDisposers.length = 0;
    snapshotListeners.clear();
    popupListeners.clear();
    nativeWindow = null;
    if (firstError !== undefined) {
      throw createToolbarWidgetsError(
        boundary,
        "FENNEVIA_FIREFOX_TOOLBAR_WIDGETS_DISPOSE_FAILED",
        "firefox-toolbar-widgets-dispose",
        "toolbar-widgets.dispose",
        firstError,
      );
    }
    return true;
  };

  try {
    assertRequiredCapabilities();
    const document = requireWindow().document as NativeRecord;
    listenerDisposers.push(
      boundary.subscribe(
        document,
        "popupshown",
        onPopupShown,
        LISTENER_OPTIONS,
      ),
    );
    listenerDisposers.push(
      boundary.subscribe(
        document,
        "popuphidden",
        onPopupHidden,
        LISTENER_OPTIONS,
      ),
    );
    const customizableUi = readCustomizableUi(requireWindow());
    if (customizableUi) {
      Reflect.apply(
        customizableUi.addListener as (...args: unknown[]) => unknown,
        customizableUi,
        [customizableUiListener],
      );
      listenerDisposers.push(() =>
        Reflect.apply(
          customizableUi.removeListener as (...args: unknown[]) => unknown,
          customizableUi,
          [customizableUiListener],
        ),
      );
    }
    const prefs = readPrefs(requireWindow());
    if (prefs) {
      prefs.addObserver(CUSTOMIZE_PREF_DOMAIN, prefObserver);
      listenerDisposers.push(() =>
        prefs.removeObserver(CUSTOMIZE_PREF_DOMAIN, prefObserver),
      );
    }
    loadPersistedState();
    snapshots.publish();
  } catch (error) {
    try {
      dispose();
    } catch (cleanupError) {
      const failure = new AggregateError(
        [error, cleanupError],
        "FENNEVIA_FIREFOX_TOOLBAR_WIDGETS_CREATE_FAILED",
        { cause: error },
      );
      throw failure;
    }
    throw error;
  }

  return Object.freeze({
    assertRequiredCapabilities,
    dispose,

    refresh(): boolean {
      if (disposed) {
        return false;
      }
      snapshots.publish();
      return true;
    },

    snapshot() {
      return Object.freeze({
        disposed,
        pendingActionCount,
        revision: snapshots.revision,
        widgetCount: snapshots.widgetCount,
      });
    },

    toolbarWidgets: publicBridge,
  });
}
