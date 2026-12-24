// SPDX-License-Identifier: MPL-2.0
import { createToolbarWidgetPopupActions } from "./popup-actions.ts";
import { editLayout, type PaletteTarget } from "./layout-edit.ts";
import {
  createNativeSettingsStore,
  SettingsNativeUnavailable,
} from "../settings/native.ts";
import {
  applyLayoutTransaction,
  SettingsRollbackError,
} from "../settings/transaction.ts";
import { settingsFirefoxIds } from "../settings/model.ts";
import { createSettingsTransfer } from "../settings/transfer.ts";
import {
  copyToolbarStyleSnapshot,
  copyShellPanelConfigSnapshot,
  copyToolbarWidgetsEditOperation,
  createDefaultShellPanelConfig,
  createDefaultToolbarStyle,
  createUnavailableToolbarWidgetsSnapshot,
  defaultProjectWidgetStyle,
  featureCompanionProjectWidgetIdSet,
  featurePaletteGroupByProjectWidgetId,
  featurePaletteProjectWidgetIds,
  featurePaletteProjectWidgetIdSet,
  featureProjectWidgetIdSet,
  PALETTE_MAX_ENTRIES,
  projectWidgetIds,
  toolbarZoneNames,
  type BrowserToolbarWidgetsBridge,
  type ProjectWidgetId,
  type ShellPanelConfigSnapshot,
  type ToolbarPaletteEntrySnapshot,
  type ToolbarWidgetKind,
  type ToolbarWidgetPartSnapshot,
  type ToolbarWidgetSnapshot,
  type ToolbarLayoutNodeSnapshot,
  type ToolbarLayoutZonesSnapshot,
  type ToolbarWidgetsEditOperation,
  type ToolbarWidgetsPopupEvent,
  type ToolbarWidgetsSnapshot,
  type ToolbarWidgetsStateEvent,
  type ToolbarZoneName,
} from "../../app/toolbar-widgets-state.ts";
import {
  isCustomizeWidgetId,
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
  countComposableLayoutTarget,
  createDefaultComposableCustomizeLayout,
  hasAccessibleComposableCustomize,
  isComposableSingletonTarget,
  migrateCustomizeLayoutV1,
  parseComposableCustomizeLayout,
  serializeComposableCustomizeLayout,
  type ComposableCustomizeLayout,
  type ComposableLayoutNode,
} from "../customize-layout.ts";
import {
  isFirefoxBridgeError,
  type FirefoxBridgeBoundary,
  type FirefoxCapabilitySnapshot,
} from "../bridge-boundary.ts";
import {
  NAVBAR_AREA,
  LAYOUT_PREF,
  PANELS_PREF,
  STYLE_PREF,
  CUSTOMIZE_PREF_DOMAIN,
  LABEL_MAX_LENGTH,
  TOOLTIP_MAX_LENGTH,
  LISTENER_OPTIONS,
  skippedWidgetIdSet,
  builtinIconTokenByWidgetId,
  compoundToolbarWidgetPartsByWidgetId,
  TOOLBAR_FLUENT_RESOURCE_IDS,
  builtinFluentIdByWidgetId,
  resolvePinnedBuiltinIconUrl,
  isNativeRecord,
  isFunction,
  isNativeNode,
  readCustomizableUi,
  readPrefs,
  readStringPref,
  isExtensionWidgetId,
  evaluateToolbarWidgetCapabilities,
  createToolbarWidgetsError,
  readSpecialKind,
  readRecordString,
  getDocumentElementById,
  querySelectorOn,
  readAttribute,
  isAllowedPresentationIconUrl,
  readFirstCollectionNode,
  readStyleListStyleImage,
  collectBuiltinIconUrlsFromRule,
  formatFluentFromLocalization,
  collectFluentResourceIds,
  readPresentationText,
  isNodeConnected,
  readExtensionActionButton,
  readExtensionIconUrl,
  readExtensionBadge,
  readExtensionLabel,
  readNodeDisabled,
} from "./support.ts";
import type { NativeRecord, NativeNode, NativePrefs } from "./support.ts";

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

const projectWidgetPresentation: ReadonlyMap<
  ProjectWidgetId,
  Readonly<{ icon: string; label: string; tooltip: string }>
> = new Map([
  [
    "address-launcher",
    {
      icon: "search",
      label: "Address launcher",
      tooltip: "Open address and search",
    },
  ],
  [
    "application-menu",
    {
      icon: "menu",
      label: "Firefox menu",
      tooltip: "Open the Firefox application menu",
    },
  ],
  ["back", { icon: "back", label: "Back", tooltip: "Go back" }],
  [
    "bookmarks",
    { icon: "bookmark", label: "Bookmarks", tooltip: "Browse bookmarks" },
  ],
  [
    "close-window",
    { icon: "close", label: "Close window", tooltip: "Close this window" },
  ],
  [
    "customize-shell",
    {
      icon: "customize",
      label: "Customize Fennevia",
      tooltip: "Customize panels and widgets",
    },
  ],
  [
    "downloads-status",
    {
      icon: "download",
      label: "Download status",
      tooltip: "Show download progress and status",
    },
  ],
  [
    "extensions",
    {
      icon: "extension",
      label: "Extensions",
      tooltip: "Open Unified Extensions",
    },
  ],
  ["forward", { icon: "forward", label: "Forward", tooltip: "Go forward" }],
  ["home", { icon: "home", label: "Home", tooltip: "Open the home page" }],
  [
    "minimize-window",
    {
      icon: "minimize",
      label: "Minimize window",
      tooltip: "Minimize this window",
    },
  ],
  ["new-tab", { icon: "plus", label: "New tab", tooltip: "Open a new tab" }],
  [
    "private-indicator",
    {
      icon: "private",
      label: "Private browsing",
      tooltip: "Private browsing window",
    },
  ],
  [
    "reload-stop",
    {
      icon: "reload",
      label: "Reload or stop",
      tooltip: "Reload or stop loading",
    },
  ],
  [
    "settings",
    { icon: "settings", label: "Settings", tooltip: "Open Firefox settings" },
  ],
  [
    "show-bookmarks",
    {
      icon: "bookmark",
      label: "Show bookmarks panel",
      tooltip: "Reveal the Fennevia bookmarks panel",
    },
  ],
  [
    "show-downloads",
    {
      icon: "download",
      label: "Open Firefox downloads",
      tooltip: "Open the Firefox downloads panel",
    },
  ],
  [
    "show-translate",
    {
      icon: "translate",
      label: "Translate this page",
      tooltip: "Open Firefox built-in translations",
    },
  ],
  ["tabs", { icon: "tab", label: "Tabs", tooltip: "Browse open tabs" }],
  [
    "toggle-maximize-window",
    {
      icon: "maximize",
      label: "Maximize or restore window",
      tooltip: "Maximize or restore this window",
    },
  ],
  [
    "trust",
    {
      icon: "shield",
      label: "Site trust",
      tooltip: "Open site information and protections",
    },
  ],
]);

const layoutPalette = [
  [{ source: "special", kind: "separator" }, "Separator"],
  [{ source: "special", kind: "spacer" }, "Space"],
  [{ source: "special", kind: "spring" }, "Flexible space"],
  [{ source: "container", direction: "row" }, "Row"],
  [{ source: "container", direction: "column" }, "Column"],
  [{ source: "wrapper", kind: "center" }, "Center"],
  [{ source: "wrapper", kind: "expanded" }, "Expanded"],
  [{ source: "wrapper", kind: "padding" }, "Padding"],
] as const;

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
  boundary,
  frame,
  onFatalError,
  window,
}: Readonly<{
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
  let revision = 0;
  let widgetCount = 0;
  let cancelRefresh: (() => void) | null = null;
  let unmigratedLayout: CustomizeLayout | null = null;
  let lastSerializedWidgets = "";
  let lastSnapshot: ToolbarWidgetsSnapshot =
    createUnavailableToolbarWidgetsSnapshot();
  let persistedLayout: ComposableCustomizeLayout | null = null;
  let persistedPanels: CustomizePanels | null = null;
  let persistedStyle: CustomizeStyle = createDefaultToolbarStyle();
  let nextPaletteTokenSequence = 0;
  const paletteTokenByKey = new Map<string, string>();
  const paletteTargetByToken = new Map<string, PaletteTarget>();
  let mutationObserver: NativeRecord | null = null;
  let builtinIconUrlCache: Map<string, string> | null = null;
  let fluentLocalization: NativeRecord | null | undefined;
  const currentHandleIds = new Set<string>();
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
  const { invoke, onPopupHidden, onPopupShown } = popupActions;

  const windowKindIsPrivate = boundary.snapshot().windowKind === "private";

  const readWrapper = (
    customizableUi: NativeRecord,
    widgetId: string,
  ): NativeRecord | null => {
    try {
      const candidate = Reflect.apply(
        customizableUi.getWidget as (...args: unknown[]) => unknown,
        customizableUi,
        [widgetId],
      );
      return isNativeRecord(candidate) ? candidate : null;
    } catch {
      return null;
    }
  };

  const readPaletteNode = (widgetId: string): NativeNode | null => {
    const ownerWindow = nativeWindow;
    if (!ownerWindow) {
      return null;
    }
    const toolbox = ownerWindow.gNavToolbox;
    if (!isNativeRecord(toolbox)) {
      return null;
    }
    const palette = toolbox.palette;
    if (
      !isNativeRecord(palette) ||
      !isFunction(palette.getElementsByAttribute)
    ) {
      return null;
    }
    try {
      const found = Reflect.apply(palette.getElementsByAttribute, palette, [
        "id",
        widgetId,
      ]);
      return readFirstCollectionNode(found);
    } catch {
      return null;
    }
  };

  const readPresentationNode = (widgetId: string): NativeNode | null => {
    const ownerWindow = nativeWindow;
    if (!ownerWindow) {
      return null;
    }
    const inDocument = getDocumentElementById(ownerWindow, widgetId);
    if (isNativeNode(inDocument)) {
      return inDocument;
    }
    return readPaletteNode(widgetId);
  };

  const getSyncFluentLocalization = (): NativeRecord | null => {
    if (fluentLocalization !== undefined) {
      return fluentLocalization;
    }
    fluentLocalization = null;
    const ownerWindow = nativeWindow;
    if (!ownerWindow || !isFunction(ownerWindow.Localization)) {
      return null;
    }
    const document = ownerWindow.document;
    const resourceIds = isNativeRecord(document)
      ? collectFluentResourceIds(document)
      : [...TOOLBAR_FLUENT_RESOURCE_IDS];
    try {
      const created = Reflect.construct(ownerWindow.Localization, [
        resourceIds,
        true,
      ]);
      if (
        !isNativeRecord(created) ||
        (!isFunction(created.formatMessagesSync) &&
          !isFunction(created.formatValueSync))
      ) {
        return null;
      }
      fluentLocalization = created;
      return created;
    } catch {
      return null;
    }
  };

  const formatFluentValue = (l10nId: string): string => {
    if (!l10nId) {
      return "";
    }
    const syncLocalization = getSyncFluentLocalization();
    if (syncLocalization) {
      const fromSync = formatFluentFromLocalization(syncLocalization, l10nId);
      if (fromSync) {
        return fromSync;
      }
    }
    const ownerWindow = nativeWindow;
    if (!ownerWindow) {
      return "";
    }
    const document = ownerWindow.document;
    if (!isNativeRecord(document)) {
      return "";
    }
    const l10n = document.l10n;
    if (!isNativeRecord(l10n)) {
      return "";
    }
    return formatFluentFromLocalization(l10n, l10nId);
  };

  const readLocalizedProperty = (
    customizableUi: NativeRecord,
    widgetId: string,
    property: "label" | "tooltiptext",
  ): string => {
    if (!isFunction(customizableUi.getLocalizedProperty)) {
      return "";
    }
    try {
      const value = Reflect.apply(
        customizableUi.getLocalizedProperty,
        customizableUi,
        [widgetId, property],
      );
      if (typeof value !== "string" || value === "") {
        return "";
      }
      return readPresentationText(value, LABEL_MAX_LENGTH, widgetId);
    } catch {
      return "";
    }
  };

  const resolveWidgetLabel = (
    customizableUi: NativeRecord,
    widgetId: string,
    wrapper: NativeRecord | null,
    node: NativeNode | null,
    isExtension: boolean,
  ): string => {
    const nodeLabel = node
      ? readPresentationText(
          readAttribute(node, "label") || readRecordString(node, "label"),
          LABEL_MAX_LENGTH,
          widgetId,
        )
      : "";
    const nodeTitle = node
      ? readPresentationText(
          readAttribute(node, "title") || readRecordString(node, "title"),
          LABEL_MAX_LENGTH,
          widgetId,
        )
      : "";
    const nodeTooltip = node
      ? readPresentationText(
          readAttribute(node, "tooltiptext") ||
            readRecordString(node, "tooltiptext"),
          LABEL_MAX_LENGTH,
          widgetId,
        )
      : "";
    const wrapperLabel = readPresentationText(
      readRecordString(wrapper, "label"),
      LABEL_MAX_LENGTH,
      widgetId,
    );
    const wrapperTooltip = readPresentationText(
      readRecordString(wrapper, "tooltiptext"),
      LABEL_MAX_LENGTH,
      widgetId,
    );
    const fluentFromNode = node
      ? formatFluentValue(readAttribute(node, "data-l10n-id"))
      : "";
    const fluentFromMap = formatFluentValue(
      builtinFluentIdByWidgetId.get(widgetId) ?? "",
    );
    // Firefox 153/154 logs an error before returning an empty value when
    // getLocalizedProperty probes a Fluent-only built-in through the legacy
    // properties bundle. Prefer the pinned Fluent mapping and retain the
    // legacy lookup only as a fallback for widgets that still need it.
    return (
      nodeLabel ||
      nodeTitle ||
      wrapperLabel ||
      fluentFromNode ||
      fluentFromMap ||
      readLocalizedProperty(customizableUi, widgetId, "label") ||
      nodeTooltip ||
      wrapperTooltip ||
      readLocalizedProperty(customizableUi, widgetId, "tooltiptext") ||
      (isExtension ? "Extension" : "Toolbar item")
    );
  };

  const resolveWidgetTooltip = (
    widgetId: string,
    wrapper: NativeRecord | null,
    node: NativeNode | null,
    label: string,
  ): string => {
    const nodeTooltip = node
      ? readPresentationText(
          readAttribute(node, "tooltiptext") ||
            readRecordString(node, "tooltiptext"),
          TOOLTIP_MAX_LENGTH,
          widgetId,
        )
      : "";
    const nodeTitle = node
      ? readPresentationText(
          readAttribute(node, "title") || readRecordString(node, "title"),
          TOOLTIP_MAX_LENGTH,
          widgetId,
        )
      : "";
    const wrapperTooltip = readPresentationText(
      readRecordString(wrapper, "tooltiptext"),
      TOOLTIP_MAX_LENGTH,
      widgetId,
    );
    return nodeTooltip || nodeTitle || wrapperTooltip || label;
  };

  const collectBuiltinIconUrlsFromDocument = (): Map<string, string> => {
    const collected = new Map<string, string>();
    const ownerWindow = nativeWindow;
    if (!ownerWindow) {
      return collected;
    }
    const document = ownerWindow.document;
    if (!isNativeRecord(document)) {
      return collected;
    }
    const styleSheets = document.styleSheets;
    if (
      !isNativeRecord(styleSheets) ||
      typeof styleSheets.length !== "number"
    ) {
      return collected;
    }
    const length = styleSheets.length;
    for (let index = 0; index < length; index += 1) {
      let sheet: unknown;
      try {
        sheet = styleSheets[index];
      } catch {
        continue;
      }
      if (!isNativeRecord(sheet)) {
        continue;
      }
      let rules: unknown;
      try {
        rules = sheet.cssRules;
      } catch {
        continue;
      }
      if (!isNativeRecord(rules) || typeof rules.length !== "number") {
        continue;
      }
      const ruleCount = rules.length;
      for (let ruleIndex = 0; ruleIndex < ruleCount; ruleIndex += 1) {
        collectBuiltinIconUrlsFromRule(rules[ruleIndex], collected);
      }
    }
    return collected;
  };

  const readCachedBuiltinIconUrl = (widgetId: string): string => {
    if (!builtinIconUrlCache) {
      builtinIconUrlCache = collectBuiltinIconUrlsFromDocument();
    }
    return builtinIconUrlCache.get(widgetId) ?? "";
  };

  const readComputedBuiltinIconUrl = (node: NativeNode): string => {
    const ownerWindow = nativeWindow;
    if (!ownerWindow || !isFunction(ownerWindow.getComputedStyle)) {
      return "";
    }
    const candidates: NativeRecord[] = [node];
    const nestedButton = querySelectorOn(node, "toolbarbutton");
    if (isNativeNode(nestedButton)) {
      candidates.unshift(nestedButton);
    }
    for (const candidate of candidates) {
      try {
        const style = Reflect.apply(ownerWindow.getComputedStyle, ownerWindow, [
          candidate,
        ]);
        const url = readStyleListStyleImage(style);
        if (isAllowedPresentationIconUrl(url, "builtin")) {
          return url;
        }
      } catch {
        // Disconnected palette nodes may not have computed chrome styles.
      }
    }
    return "";
  };

  const readBuiltinIconUrl = (
    widgetId: string,
    node: NativeNode | null,
  ): string => {
    if (node) {
      const computed = readComputedBuiltinIconUrl(node);
      if (computed) {
        return computed;
      }
    }
    const cached = readCachedBuiltinIconUrl(widgetId);
    if (cached) {
      return cached;
    }
    const pinned = resolvePinnedBuiltinIconUrl(
      widgetId,
      boundary.snapshot().firefoxVersion,
    );
    return isAllowedPresentationIconUrl(pinned, "builtin") ? pinned : "";
  };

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

  const widgetSnapshotForMissing = (
    customizableUi: NativeRecord,
    widgetId: string,
    readPresentation = true,
  ): ToolbarWidgetSnapshot => {
    const wrapper = readPresentation
      ? readWrapper(customizableUi, widgetId)
      : null;
    const isExtension =
      wrapper?.webExtension === true ||
      isExtensionWidgetId(customizableUi, widgetId);
    const presentationNode = readPresentation
      ? readPresentationNode(widgetId)
      : null;
    const label = resolveWidgetLabel(
      customizableUi,
      widgetId,
      wrapper,
      presentationNode,
      isExtension,
    );
    let iconUrl = "";
    if (isExtension && presentationNode) {
      const actionButton = readExtensionActionButton(presentationNode);
      iconUrl = actionButton ? readExtensionIconUrl(actionButton) : "";
    } else if (!isExtension) {
      iconUrl = readBuiltinIconUrl(widgetId, presentationNode);
    }
    return Object.freeze({
      badgeBackground: "",
      badgeText: "",
      badgeTextColor: "",
      disabled: true,
      handle: "",
      icon: isExtension
        ? "extension"
        : (builtinIconTokenByWidgetId.get(widgetId) ?? "generic"),
      iconUrl,
      kind: isExtension ? ("extension-action" as const) : ("built-in" as const),
      label,
      missing: true,
      parts: Object.freeze([]),
      tooltip: resolveWidgetTooltip(widgetId, wrapper, presentationNode, label),
    });
  };

  const readCompoundWidgetParts = (
    customizableUi: NativeRecord,
    widgetId: string,
    node: NativeNode,
  ): readonly ToolbarWidgetPartSnapshot[] | null => {
    const specifications = compoundToolbarWidgetPartsByWidgetId.get(widgetId);
    if (!specifications) {
      return Object.freeze([]);
    }
    const resolved: Array<
      Readonly<{
        node: NativeNode;
        specification: (typeof specifications)[number];
      }>
    > = [];
    for (const specification of specifications) {
      const candidate = querySelectorOn(node, `#${specification.nodeId}`);
      if (!isNativeNode(candidate) || !isNodeConnected(candidate)) {
        return null;
      }
      resolved.push(Object.freeze({ node: candidate, specification }));
    }
    return Object.freeze(
      resolved.map(({ node: partNode, specification }) => {
        const nodeLabel = readPresentationText(
          readAttribute(partNode, "label") ||
            readRecordString(partNode, "label"),
          LABEL_MAX_LENGTH,
          specification.nodeId,
        );
        const label =
          resolveWidgetLabel(
            customizableUi,
            specification.nodeId,
            null,
            partNode,
            false,
          ) || specification.fallbackLabel;
        return Object.freeze({
          disabled: readNodeDisabled(node) || readNodeDisabled(partNode),
          handle: registry.register(partNode),
          icon: specification.icon,
          iconUrl: readBuiltinIconUrl(specification.nodeId, partNode),
          kind: "built-in" as const,
          label,
          tooltip: resolveWidgetTooltip(
            specification.nodeId,
            null,
            partNode,
            label,
          ),
          valueText: specification.displayLabel ? nodeLabel : "",
        });
      }),
    );
  };

  const readWidgetEntryForId = (
    customizableUi: NativeRecord,
    widgetId: string,
  ): Readonly<{ node: NativeRecord | null; widget: ToolbarWidgetSnapshot }> => {
    // Persisted/imported IDs may outlive their widgets. Never turn an arbitrary
    // native DOM ID into an action merely because Firefox can wrap it as XUL.
    if (
      !readPlacedWidgetIds(customizableUi).includes(widgetId) &&
      !readUnusedWidgetIds(customizableUi).includes(widgetId)
    ) {
      return Object.freeze({
        node: null,
        widget: widgetSnapshotForMissing(customizableUi, widgetId, false),
      });
    }
    const ownerWindow = requireWindow();
    const node = getDocumentElementById(ownerWindow, widgetId);
    if (!isNativeNode(node) || !isNodeConnected(node)) {
      return Object.freeze({
        node: null,
        widget: widgetSnapshotForMissing(customizableUi, widgetId),
      });
    }
    const wrapper = readWrapper(customizableUi, widgetId);
    const isExtension =
      wrapper?.webExtension === true ||
      isExtensionWidgetId(customizableUi, widgetId);
    const compoundParts = isExtension
      ? Object.freeze([])
      : readCompoundWidgetParts(customizableUi, widgetId, node);
    if (compoundParts === null) {
      return Object.freeze({
        node,
        widget: widgetSnapshotForMissing(customizableUi, widgetId),
      });
    }
    const handle = registry.register(node);

    if (isExtension) {
      const actionButton = readExtensionActionButton(node);
      const badge = actionButton
        ? readExtensionBadge(actionButton)
        : Object.freeze({ background: "", text: "", textColor: "" });
      const label =
        readExtensionLabel(node) ||
        resolveWidgetLabel(customizableUi, widgetId, wrapper, node, true);
      return Object.freeze({
        node,
        widget: Object.freeze({
          badgeBackground: badge.background,
          badgeText: badge.text,
          badgeTextColor: badge.textColor,
          disabled: actionButton
            ? readNodeDisabled(actionButton)
            : readNodeDisabled(node),
          handle,
          icon: "extension",
          iconUrl: actionButton ? readExtensionIconUrl(actionButton) : "",
          kind: "extension-action" as const,
          label,
          missing: false,
          parts: Object.freeze([]),
          tooltip: resolveWidgetTooltip(widgetId, wrapper, node, label),
        }),
      });
    }

    const label = resolveWidgetLabel(
      customizableUi,
      widgetId,
      wrapper,
      node,
      false,
    );
    return Object.freeze({
      node,
      widget: Object.freeze({
        badgeBackground: "",
        badgeText: "",
        badgeTextColor: "",
        disabled: readNodeDisabled(node),
        handle,
        icon: builtinIconTokenByWidgetId.get(widgetId) ?? "generic",
        iconUrl: readBuiltinIconUrl(widgetId, node),
        kind: "built-in" as const,
        label,
        missing: false,
        parts: compoundParts,
        tooltip: resolveWidgetTooltip(widgetId, wrapper, node, label),
      }),
    });
  };

  const resolveComposableLayout = (): ComposableCustomizeLayout =>
    persistedLayout ??
    createDefaultComposableCustomizeLayout(persistedPanels?.sidePanelLayout);

  const readComposableLayoutNodeSnapshot = (
    customizableUi: NativeRecord,
    node: ComposableLayoutNode,
    observedNodes: Array<NativeRecord | null>,
    nextHandleIds: Set<string>,
  ): ToolbarLayoutNodeSnapshot => {
    if (node.type === "container") {
      return Object.freeze({
        children: Object.freeze(
          node.children.map((child) =>
            readComposableLayoutNodeSnapshot(
              customizableUi,
              child,
              observedNodes,
              nextHandleIds,
            ),
          ),
        ),
        direction: node.direction,
        instanceId: node.instanceId,
        padding: node.padding ?? "none",
        type: "container" as const,
      });
    }
    if (node.type === "wrapper") {
      return Object.freeze({
        children: Object.freeze(
          node.children.map((child) =>
            readComposableLayoutNodeSnapshot(
              customizableUi,
              child,
              observedNodes,
              nextHandleIds,
            ),
          ),
        ),
        instanceId: node.instanceId,
        kind: node.kind,
        type: "wrapper" as const,
      });
    }
    let built: Readonly<{
      node: NativeRecord | null;
      widget: ToolbarWidgetSnapshot;
    }>;
    let projectId: ProjectWidgetId | "" = "";
    if (node.target.source === "project") {
      projectId = node.target.id;
      built = Object.freeze({
        node: null,
        widget: widgetSnapshotForProject(node.target.id),
      });
    } else if (node.target.source === "special") {
      built = Object.freeze({
        node: null,
        widget: widgetSnapshotForSpecial(node.target.kind),
      });
    } else {
      built = readWidgetEntryForId(customizableUi, node.target.id);
    }
    observedNodes.push(built.node);
    if (built.widget.handle !== "") {
      nextHandleIds.add(built.widget.handle);
    }
    for (const part of built.widget.parts) {
      nextHandleIds.add(part.handle);
    }
    return Object.freeze({
      instanceId: node.instanceId,
      projectId,
      style:
        projectId === ""
          ? ""
          : (node.style ?? defaultProjectWidgetStyle(projectId)),
      type: "item" as const,
      widget: built.widget,
    });
  };

  const paletteTokenFor = (key: string): string => {
    const existing = paletteTokenByKey.get(key);
    if (existing) {
      return existing;
    }
    const token = `palette-${++nextPaletteTokenSequence}`;
    paletteTokenByKey.set(key, token);
    return token;
  };

  const readPlacedWidgetIds = (
    customizableUi: NativeRecord,
  ): readonly string[] => {
    let areas: unknown;
    try {
      areas = customizableUi.areas;
    } catch {
      areas = undefined;
    }
    const areaList = Array.isArray(areas) ? areas : [NAVBAR_AREA];
    const ids: string[] = [];
    const seen = new Set<string>();
    for (const area of areaList) {
      if (typeof area !== "string") {
        continue;
      }
      let widgetIds: unknown;
      try {
        widgetIds = Reflect.apply(
          customizableUi.getWidgetIdsInArea as (...args: unknown[]) => unknown,
          customizableUi,
          [area],
        );
      } catch {
        continue;
      }
      if (!Array.isArray(widgetIds)) {
        continue;
      }
      for (const widgetId of widgetIds) {
        if (typeof widgetId === "string" && !seen.has(widgetId)) {
          seen.add(widgetId);
          ids.push(widgetId);
        }
      }
    }
    return ids;
  };

  const readUnusedWidgetIds = (
    customizableUi: NativeRecord,
  ): readonly string[] => {
    if (!isFunction(customizableUi.getUnusedWidgets)) {
      return [];
    }
    const ownerWindow = nativeWindow;
    const navToolbox = ownerWindow?.gNavToolbox;
    const palette = isNativeRecord(navToolbox) ? navToolbox.palette : undefined;
    if (!isNativeRecord(palette)) {
      return [];
    }
    try {
      const wrappers = Reflect.apply(
        customizableUi.getUnusedWidgets,
        customizableUi,
        [palette],
      );
      if (!Array.isArray(wrappers)) {
        return [];
      }
      const ids: string[] = [];
      for (const wrapper of wrappers) {
        if (isNativeRecord(wrapper) && typeof wrapper.id === "string") {
          ids.push(wrapper.id);
        }
      }
      return ids;
    } catch {
      return [];
    }
  };

  const paletteEntryForWidgetId = (
    customizableUi: NativeRecord,
    widgetId: string,
  ): ToolbarPaletteEntrySnapshot | null => {
    if (
      skippedWidgetIdSet.has(widgetId) ||
      readSpecialKind(widgetId) !== null ||
      !isCustomizeWidgetId(widgetId)
    ) {
      return null;
    }
    const wrapper = readWrapper(customizableUi, widgetId);
    if (windowKindIsPrivate && wrapper?.showInPrivateBrowsing === false) {
      return null;
    }
    const isExtension =
      wrapper?.webExtension === true ||
      isExtensionWidgetId(customizableUi, widgetId);
    const presentationNode = readPresentationNode(widgetId);
    const liveNode =
      isNativeNode(presentationNode) && isNodeConnected(presentationNode)
        ? presentationNode
        : null;
    let label: string;
    let iconUrl: string;
    if (isExtension) {
      const actionButton = liveNode
        ? readExtensionActionButton(liveNode)
        : presentationNode
          ? readExtensionActionButton(presentationNode)
          : null;
      iconUrl = actionButton ? readExtensionIconUrl(actionButton) : "";
      label =
        (liveNode ? readExtensionLabel(liveNode) : "") ||
        resolveWidgetLabel(
          customizableUi,
          widgetId,
          wrapper,
          presentationNode,
          true,
        );
    } else {
      label = resolveWidgetLabel(
        customizableUi,
        widgetId,
        wrapper,
        presentationNode,
        false,
      );
      iconUrl = readBuiltinIconUrl(widgetId, presentationNode);
    }
    const token = paletteTokenFor(`w:${widgetId}`);
    paletteTargetByToken.set(
      token,
      Object.freeze({ id: widgetId, source: "firefox" as const }),
    );
    return Object.freeze({
      featureGroup: "" as const,
      icon: isExtension
        ? "extension"
        : (builtinIconTokenByWidgetId.get(widgetId) ?? "generic"),
      iconUrl,
      kind: isExtension ? ("extension-action" as const) : ("built-in" as const),
      label,
      token,
    });
  };

  const buildPalette = (
    customizableUi: NativeRecord,
    layout: ComposableCustomizeLayout,
  ): readonly ToolbarPaletteEntrySnapshot[] => {
    paletteTargetByToken.clear();
    const entries: ToolbarPaletteEntrySnapshot[] = [];
    const placedInLayout = new Set(settingsFirefoxIds(layout));
    const orderedProjectWidgetIds = [
      ...featurePaletteProjectWidgetIds,
      ...projectWidgetIds.filter(
        (id) => !featurePaletteProjectWidgetIdSet.has(id),
      ),
    ];
    const availableProjectWidgetIds = orderedProjectWidgetIds.filter((id) => {
      const target = Object.freeze({ id, source: "project" as const });
      const placed = countComposableLayoutTarget(layout, target) > 0;
      return !(
        placed &&
        (!layout.allowMultiplePlacements || isComposableSingletonTarget(target))
      );
    });
    const availableFeatureGroups = new Set(
      availableProjectWidgetIds
        .filter((id) => featureProjectWidgetIdSet.has(id))
        .map((id) => featurePaletteGroupByProjectWidgetId[id]),
    );
    for (const id of availableProjectWidgetIds) {
      const target = Object.freeze({ id, source: "project" as const });
      const presentation = projectWidgetPresentation.get(id);
      const token = paletteTokenFor(`p:${id}`);
      const fixedFeatureGroup = featurePaletteGroupByProjectWidgetId[id] ?? "";
      const isFeature = featureProjectWidgetIdSet.has(id);
      const isAvailableCompanion =
        featureCompanionProjectWidgetIdSet.has(id) &&
        fixedFeatureGroup !== "" &&
        availableFeatureGroups.has(fixedFeatureGroup);
      paletteTargetByToken.set(token, target);
      entries.push(
        Object.freeze({
          featureGroup:
            isFeature || isAvailableCompanion ? fixedFeatureGroup : "",
          icon: presentation?.icon ?? "generic",
          iconUrl: "",
          kind: isFeature
            ? ("feature" as const)
            : isAvailableCompanion
              ? ("feature-companion" as const)
              : ("project" as const),
          label: presentation?.label ?? "Fennevia widget",
          token,
        }),
      );
    }
    const candidateIds = [
      ...readPlacedWidgetIds(customizableUi),
      ...readUnusedWidgetIds(customizableUi),
    ];
    const seen = new Set<string>();
    for (const widgetId of candidateIds) {
      // Layout tools remain available even when the native inventory fills the palette.
      if (entries.length >= PALETTE_MAX_ENTRIES - layoutPalette.length) break;
      if (
        seen.has(widgetId) ||
        (placedInLayout.has(widgetId) && !layout.allowMultiplePlacements)
      ) {
        continue;
      }
      seen.add(widgetId);
      const entry = paletteEntryForWidgetId(customizableUi, widgetId);
      if (entry) {
        entries.push(entry);
      }
    }
    for (const [target, label] of layoutPalette) {
      const key =
        target.source === "container" ? target.direction : target.kind;
      const token = paletteTokenFor(`${target.source}:${key}`);
      paletteTargetByToken.set(token, Object.freeze(target));
      entries.push(
        Object.freeze({
          featureGroup: "" as const,
          icon: target.source === "special" ? "" : key,
          iconUrl: "",
          kind: target.source,
          label,
          token,
        }),
      );
    }
    return Object.freeze(entries);
  };

  const disconnectWidgetObserver = (): void => {
    const observer = mutationObserver;
    mutationObserver = null;
    if (observer && isFunction(observer.disconnect))
      Reflect.apply(observer.disconnect, observer, []);
  };

  const observeWidgetNodes = (
    nodes: ReadonlyArray<NativeRecord | null>,
  ): void => {
    disconnectWidgetObserver();
    const ownerWindow = nativeWindow;
    if (!ownerWindow) {
      return;
    }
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
        if (!node) {
          continue;
        }
        Reflect.apply(observer.observe, observer, [
          node,
          Object.freeze({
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
          }),
        ]);
      }
    } catch {
      // Optional observation may fail after a subset of nodes is attached.
      disconnectWidgetObserver();
    }
  };

  const buildSnapshot = (): Readonly<{
    serialized: string;
    snapshot: ToolbarWidgetsSnapshot;
  }> => {
    const ownerWindow = requireWindow();
    const customizableUi = readCustomizableUi(ownerWindow);
    if (!customizableUi) {
      paletteTargetByToken.clear();
      widgetCount = 0;
      observeWidgetNodes([]);
      return Object.freeze({
        serialized: "unavailable",
        snapshot: createUnavailableToolbarWidgetsSnapshot(),
      });
    }
    const layout = resolveComposableLayout();
    const layoutEntries: Array<
      readonly [ToolbarZoneName, readonly ToolbarLayoutNodeSnapshot[]]
    > = [];
    const nodes: Array<NativeRecord | null> = [];
    const nextHandleIds = new Set<string>();
    for (const zone of toolbarZoneNames) {
      const projected = Object.freeze(
        layout.zones[zone].map((node) =>
          readComposableLayoutNodeSnapshot(
            customizableUi,
            node,
            nodes,
            nextHandleIds,
          ),
        ),
      );
      layoutEntries.push([zone, projected]);
    }
    for (const staleId of currentHandleIds) {
      if (!nextHandleIds.has(staleId)) {
        try {
          registry.release(staleId);
        } catch {
          // A stale handle may already be gone; refresh continues.
        }
      }
    }
    currentHandleIds.clear();
    for (const id of nextHandleIds) {
      currentHandleIds.add(id);
    }
    widgetCount = nodes.length;
    observeWidgetNodes(nodes);
    const prefs = readPrefs(ownerWindow);
    const snapshot: ToolbarWidgetsSnapshot = Object.freeze({
      allowMultiplePlacements: layout.allowMultiplePlacements,
      available: true,
      canEdit: prefs !== null,
      layout: Object.freeze(
        Object.fromEntries(layoutEntries),
      ) as ToolbarLayoutZonesSnapshot,
      layoutState: unmigratedLayout
        ? "reset-required"
        : persistedLayout
          ? "customized"
          : "default",
      palette: buildPalette(customizableUi, layout),
      panels: copyShellPanelConfigSnapshot(
        persistedPanels ?? createDefaultShellPanelConfig(),
      ),
      panelsCustomized: persistedPanels !== null,
      style: copyToolbarStyleSnapshot(persistedStyle),
    });
    return Object.freeze({
      serialized: JSON.stringify(snapshot),
      snapshot,
    });
  };

  const publishSnapshotIfChanged = (): void => {
    if (disposed) {
      return;
    }
    cancelRefresh?.();
    const built = buildSnapshot();
    if (built.serialized === lastSerializedWidgets) {
      return;
    }
    lastSerializedWidgets = built.serialized;
    lastSnapshot = built.snapshot;
    revision += 1;
    const event: ToolbarWidgetsStateEvent = Object.freeze({
      revision,
      snapshot: lastSnapshot,
      type: "snapshot" as const,
    });
    for (const listener of Array.from(snapshotListeners)) {
      listener(event);
    }
  };

  const scheduleRefresh = (): void => {
    if (disposed || cancelRefresh) return;
    const owner = requireWindow();
    const { setTimeout, clearTimeout } = owner;
    if (isFunction(setTimeout) && isFunction(clearTimeout)) {
      const timer = Reflect.apply(setTimeout, owner, [
        () => {
          cancelRefresh = null;
          publishSnapshotIfChanged();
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
      if (active) publishSnapshotIfChanged();
    });
  };

  const customizableUiListener = Object.freeze({
    onAreaReset: () => scheduleRefresh(),
    onCustomizeEnd: () => scheduleRefresh(),
    onWidgetAdded: () => scheduleRefresh(),
    onWidgetCreated: () => scheduleRefresh(),
    onWidgetDestroyed: () => scheduleRefresh(),
    onWidgetInstanceRemoved: () => scheduleRefresh(),
    onWidgetMoved: () => scheduleRefresh(),
    onWidgetOverflow: () => scheduleRefresh(),
    onWidgetRemoved: () => scheduleRefresh(),
    onWidgetReset: () => scheduleRefresh(),
    onWidgetUndoMove: () => scheduleRefresh(),
    onWidgetUnderflow: () => scheduleRefresh(),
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
        "INVALID" | "UNAVAILABLE" | "STALE" | "FAILED" | "ROLLBACK_FAILED",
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
    if (cancelRefresh) publishSnapshotIfChanged();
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
        if (validated.revision !== revision)
          throw editError("STALE", "toolbar-widgets.edit-revision");
        if (unmigratedLayout && validated.type !== "reset-layout") {
          throw editError("UNAVAILABLE", "toolbar-widgets.legacy-layout");
        }
        let next: ComposableCustomizeLayout | null;
        try {
          next = editLayout(base, validated, paletteTargetByToken);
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
      publishSnapshotIfChanged();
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
      publishSnapshotIfChanged();
    },
  });

  const publicBridge: BrowserToolbarWidgetsBridge = Object.freeze({
    transferSettings: settingsTransfer.transfer,
    edit,

    invoke,

    snapshot(): ToolbarWidgetsSnapshot {
      requireWindow();
      return lastSnapshot;
    },

    subscribe(
      listener: (event: ToolbarWidgetsStateEvent) => void,
    ): () => boolean {
      requireWindow();
      if (typeof listener !== "function") {
        throw createToolbarWidgetsError(
          boundary,
          "FENNEVIA_FIREFOX_TOOLBAR_WIDGETS_LISTENER_INVALID",
          "firefox-toolbar-widgets-subscribe",
          "toolbar-widgets.subscribe",
        );
      }
      snapshotListeners.add(listener);
      let subscribed = true;
      return Object.freeze(() => {
        if (!subscribed) {
          return false;
        }
        subscribed = false;
        snapshotListeners.delete(listener);
        return true;
      });
    },

    subscribePopup(
      listener: (event: ToolbarWidgetsPopupEvent) => void,
    ): () => boolean {
      requireWindow();
      if (typeof listener !== "function") {
        throw createToolbarWidgetsError(
          boundary,
          "FENNEVIA_FIREFOX_TOOLBAR_WIDGETS_LISTENER_INVALID",
          "firefox-toolbar-widgets-subscribe",
          "toolbar-widgets.subscribe",
        );
      }
      popupListeners.add(listener);
      let subscribed = true;
      return Object.freeze(() => {
        if (!subscribed) {
          return false;
        }
        subscribed = false;
        popupListeners.delete(listener);
        return true;
      });
    },
  });

  const dispose = (): boolean => {
    if (disposed) return false;
    disposed = true;
    let firstError: unknown;
    for (const cleanup of [
      settingsTransfer.dispose,
      popupActions.dispose,
      cancelRefresh,
      disconnectWidgetObserver,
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
    currentHandleIds.clear();
    paletteTokenByKey.clear();
    paletteTargetByToken.clear();
    builtinIconUrlCache = null;
    fluentLocalization = null;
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
    const built = buildSnapshot();
    lastSerializedWidgets = built.serialized;
    lastSnapshot = built.snapshot;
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
      publishSnapshotIfChanged();
      return true;
    },

    snapshot() {
      return Object.freeze({
        disposed,
        pendingActionCount,
        revision,
        widgetCount,
      });
    },

    toolbarWidgets: publicBridge,
  });
}
