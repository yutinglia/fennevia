// SPDX-License-Identifier: MPL-2.0
import {
  copyToolbarStyleSnapshot,
  copyShellPanelConfigSnapshot,
  createDefaultShellPanelConfig,
  createUnavailableToolbarWidgetsSnapshot,
  defaultProjectWidgetStyle,
  toolbarZoneNames,
  type ToolbarWidgetsSnapshot,
  type ToolbarWidgetsStateEvent,
  type ProjectWidgetId,
  type ToolbarWidgetKind,
  type ToolbarWidgetSnapshot,
  type ToolbarLayoutNodeSnapshot,
  type ToolbarLayoutZonesSnapshot,
} from "../../app/toolbar-widgets-state.ts";
import {
  isFirefoxBridgeError,
  type FirefoxBridgeBoundary,
} from "../bridge-boundary.ts";
import type {
  ComposableCustomizeLayout,
  ComposableLayoutNode,
} from "../customize-layout.ts";
import type { CustomizeStyle, CustomizePanels } from "../customize-model.ts";
import { createNativeWidgetReader } from "./native-widget-reader.ts";
import {
  createWidgetPalette,
  projectWidgetPresentation,
  readWidgetInventory,
} from "./palette.ts";
import {
  createToolbarWidgetsError,
  readPrefs,
  readCustomizableUi,
  isFunction,
  type NativeRecord,
} from "./support.ts";

const observationOptions = Object.freeze({
  attributeFilter: Object.freeze([
    "badge",
    "badgeStyle",
    "disabled",
    "label",
    "style",
    "tooltiptext",
  ]),
  attributes: true,
  subtree: true,
});

const widgetSnapshotForSpecial = (
  kind: ToolbarWidgetKind,
): ToolbarWidgetSnapshot =>
  Object.freeze({
    badgeBackground: "",
    badgeText: "",
    badgeTextColor: "",
    disabled: false,
    handle: "",
    icon: "",
    iconUrl: "",
    kind,
    label: "",
    missing: false,
    parts: Object.freeze([]),
    tooltip: "",
  });

const widgetSnapshotForProject = (
  id: ProjectWidgetId,
): ToolbarWidgetSnapshot => {
  const presentation = projectWidgetPresentation.get(id);
  return Object.freeze({
    badgeBackground: "",
    badgeText: "",
    badgeTextColor: "",
    disabled: false,
    handle: "",
    icon: presentation?.icon ?? "generic",
    iconUrl: "",
    kind: "project" as const,
    label: presentation?.label ?? "Fennevia widget",
    missing: false,
    parts: Object.freeze([]),
    tooltip: presentation?.tooltip ?? presentation?.label ?? "",
  });
};

export function createToolbarSnapshots({
  boundary,
  requireWindow,
  registry,
  readSettings,
  listeners,
}: Readonly<{
  boundary: FirefoxBridgeBoundary;
  requireWindow: () => NativeRecord;
  registry: Pick<
    ReturnType<FirefoxBridgeBoundary["createHandleRegistry"]>,
    "register" | "release"
  >;
  readSettings: () => {
    layout: ComposableCustomizeLayout;
    layoutState: ToolbarWidgetsSnapshot["layoutState"];
    panels: CustomizePanels | null;
    style: CustomizeStyle;
  };
  listeners: ReadonlySet<(event: ToolbarWidgetsStateEvent) => void>;
}>) {
  const { firefoxVersion, windowKind } = boundary.snapshot();
  let currentHandleIds = new Set<string>();
  const reader = createNativeWidgetReader(
    requireWindow,
    (node) => {
      // A later native getter can fail before the widget or its parts return.
      const id = registry.register(node);
      currentHandleIds.add(id);
      return id;
    },
    firefoxVersion,
    windowKind === "private",
  );
  const palette = createWidgetPalette();
  let disposed = false;
  let revision = 0;
  let widgetCount = 0;
  let cancelRefresh: (() => void) | null = null;
  let mutationObserver: NativeRecord | null = null;
  let lastSerializedWidgets: string | undefined;
  let lastSnapshot = createUnavailableToolbarWidgetsSnapshot();

  const disconnectWidgetObserver = (): void => {
    const observer = mutationObserver;
    mutationObserver = null;
    if (observer && isFunction(observer.disconnect))
      Reflect.apply(observer.disconnect, observer, []);
  };

  const observeWidgetNodes = (nodes: ReadonlySet<NativeRecord>): void => {
    disconnectWidgetObserver();
    if (!nodes.size) return;
    const ownerWindow = requireWindow();
    const ObserverConstructor = ownerWindow.MutationObserver;
    if (!isFunction(ObserverConstructor)) {
      return;
    }
    try {
      const observer = Reflect.construct(ObserverConstructor, [
        () => {
          scheduleRefresh();
        },
      ]) as NativeRecord;
      if (!isFunction(observer.observe) || !isFunction(observer.disconnect)) {
        return;
      }
      mutationObserver = observer;
      for (const node of nodes) {
        Reflect.apply(observer.observe, observer, [node, observationOptions]);
      }
    } catch {
      // Optional observation may fail after a subset of nodes is attached.
      disconnectWidgetObserver();
    }
  };

  const updateHandles = (next: Set<string>) => {
    for (const id of currentHandleIds) {
      if (!next.has(id)) registry.release(id);
    }
    currentHandleIds = next;
  };

  const buildSnapshot = (): ToolbarWidgetsSnapshot | null => {
    const ownerWindow = requireWindow();
    const ui = readCustomizableUi(ownerWindow);
    if (!ui) return null;
    const { layout, layoutState, panels, style } = readSettings();
    const inventory = readWidgetInventory(ownerWindow, ui);
    const nodes = new Set<NativeRecord>();
    const nextHandles = new Set<string>();
    const placedProject = new Set<ProjectWidgetId>();
    const placedFirefox = new Set<string>();
    let count = 0;

    const project = (node: ComposableLayoutNode): ToolbarLayoutNodeSnapshot => {
      if (node.type !== "item") {
        const children = Object.freeze(node.children.map(project));
        const { instanceId } = node;
        return node.type === "container"
          ? Object.freeze({
              children,
              direction: node.direction,
              instanceId,
              padding: node.padding ?? "none",
              type: node.type,
            })
          : Object.freeze({
              children,
              instanceId,
              kind: node.kind,
              type: node.type,
            });
      }
      count++;
      let widget: ToolbarWidgetSnapshot;
      let projectId: ProjectWidgetId | "" = "";
      const { target } = node;
      if (target.source === "project") {
        projectId = target.id;
        placedProject.add(projectId);
        widget = widgetSnapshotForProject(projectId);
      } else if (target.source === "special") {
        widget = widgetSnapshotForSpecial(target.kind);
      } else {
        placedFirefox.add(target.id);
        const entry = reader.readWidgetEntryForId(inventory, ui, target.id);
        if (entry.node) nodes.add(entry.node);
        widget = entry.widget;
        if (widget.handle) nextHandles.add(widget.handle);
        for (const part of widget.parts) nextHandles.add(part.handle);
      }
      return Object.freeze({
        instanceId: node.instanceId,
        projectId,
        style:
          projectId === ""
            ? ""
            : (node.style ?? defaultProjectWidgetStyle(projectId)),
        type: node.type,
        widget,
      });
    };
    const projected = Object.fromEntries(
      toolbarZoneNames.map((zone) => [
        zone,
        Object.freeze(layout.zones[zone].map(project)),
      ]),
    ) as ToolbarLayoutZonesSnapshot;
    const snapshot: ToolbarWidgetsSnapshot = Object.freeze({
      allowMultiplePlacements: layout.allowMultiplePlacements,
      available: true,
      canEdit: readPrefs(ownerWindow) !== null,
      layout: Object.freeze(projected),
      layoutState,
      palette: palette.build(
        layout.allowMultiplePlacements,
        placedProject,
        placedFirefox,
        inventory,
        (id) => reader.paletteEntryForWidgetId(ui, id),
      ),
      panels: copyShellPanelConfigSnapshot(
        panels ?? createDefaultShellPanelConfig(),
      ),
      panelsCustomized: panels !== null,
      style: copyToolbarStyleSnapshot(style),
    });
    updateHandles(nextHandles);
    widgetCount = count;
    observeWidgetNodes(nodes);
    return snapshot;
  };

  const notify = (next: ToolbarWidgetsSnapshot): void => {
    const serialized = JSON.stringify(next);
    if (serialized === lastSerializedWidgets) return;
    const initial = lastSerializedWidgets === undefined;
    lastSerializedWidgets = serialized;
    lastSnapshot = next;
    if (initial) return;
    revision++;
    const event: ToolbarWidgetsStateEvent = Object.freeze({
      revision,
      snapshot: next,
      type: "snapshot",
    });
    for (const listener of Array.from(listeners)) listener(event);
  };

  const resetSnapshot = (): void => {
    palette.clear();
    widgetCount = 0;
    updateHandles(new Set());
    try {
      disconnectWidgetObserver();
    } finally {
      notify(createUnavailableToolbarWidgetsSnapshot());
    }
  };

  const publish = (): void => {
    if (disposed) return;
    let next: ToolbarWidgetsSnapshot | null;
    try {
      cancelRefresh?.();
      next = buildSnapshot();
      if (!next) {
        resetSnapshot();
        return;
      }
    } catch (error) {
      // The queued change may revoke access. A failed read must not leave
      // the previous snapshot or a partially registered action usable.
      let cause = error;
      try {
        resetSnapshot();
      } catch (cleanupError) {
        cause = new AggregateError(
          [error, cleanupError],
          "Toolbar refresh failed",
          { cause: error },
        );
      }
      if (isFirefoxBridgeError(cause)) throw cause;
      throw createToolbarWidgetsError(
        boundary,
        "FENNEVIA_FIREFOX_TOOLBAR_WIDGETS_SNAPSHOT_FAILED",
        "firefox-toolbar-widgets-snapshot",
        "window.CustomizableUI",
        cause,
      );
    }
    notify(next);
  };

  const scheduleRefresh = (): void => {
    if (disposed || cancelRefresh) return;
    const owner = requireWindow();
    const { setTimeout, clearTimeout } = owner;
    if (isFunction(setTimeout) && isFunction(clearTimeout)) {
      const timer = Reflect.apply(setTimeout, owner, [
        () => {
          cancelRefresh = null;
          publish();
        },
        0,
      ]);
      cancelRefresh = () => {
        cancelRefresh = null;
        Reflect.apply(clearTimeout, owner, [timer]);
      };
      return;
    }
    // Microtasks have no native cancellation handle.
    let active = true;
    cancelRefresh = () => {
      active = false;
      cancelRefresh = null;
    };
    queueMicrotask(() => {
      if (active) publish();
    });
  };

  return {
    publish,
    scheduleRefresh,
    flushPending() {
      if (cancelRefresh) publish();
    },
    get snapshot() {
      return lastSnapshot;
    },
    get revision() {
      return revision;
    },
    get widgetCount() {
      return widgetCount;
    },
    get paletteTargets() {
      return palette.targets;
    },
    dispose() {
      disposed = true;
      lastSnapshot = createUnavailableToolbarWidgetsSnapshot();
      lastSerializedWidgets = undefined;
      currentHandleIds.clear();
      reader.dispose();
      palette.clear();
      try {
        cancelRefresh?.();
      } finally {
        disconnectWidgetObserver();
      }
    },
  };
}
