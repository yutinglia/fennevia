// SPDX-License-Identifier: MPL-2.0
import type {
  ToolbarPaletteEntrySnapshot,
  ToolbarWidgetPartSnapshot,
  ToolbarWidgetSnapshot,
} from "../../app/toolbar-widgets-state.ts";
import {
  LABEL_MAX_LENGTH,
  TOOLTIP_MAX_LENGTH,
  EXTENSION_WIDGET_SUFFIX,
  builtinIconTokenByWidgetId,
  compoundToolbarWidgetPartsByWidgetId,
  TOOLBAR_FLUENT_RESOURCE_IDS,
  builtinFluentIdByWidgetId,
  resolvePinnedBuiltinIconUrl,
  isNativeRecord,
  isFunction,
  isNativeNode,
  isExtensionWidgetId,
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
  type NativeRecord,
  type NativeNode,
} from "./support.ts";

export function createNativeWidgetReader(
  requireWindow: () => NativeRecord,
  register: (node: object) => string,
  firefoxVersion: string,
  windowKindIsPrivate: boolean,
) {
  let builtinIconUrlCache: Map<string, string> | null = null;
  let fluentLocalization: NativeRecord | null | undefined;
  const hiddenInWindow = (
    ui: NativeRecord,
    id: string,
    wrapper: NativeRecord | null,
  ): boolean =>
    windowKindIsPrivate &&
    (wrapper
      ? wrapper.showInPrivateBrowsing === false
      : id.endsWith(EXTENSION_WIDGET_SUFFIX) || isExtensionWidgetId(ui, id));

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
    const ownerWindow = requireWindow();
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
    const ownerWindow = requireWindow();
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
    const ownerWindow = requireWindow();
    if (!isFunction(ownerWindow.Localization)) {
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
    const ownerWindow = requireWindow();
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
    const ownerWindow = requireWindow();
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
    const ownerWindow = requireWindow();
    if (!isFunction(ownerWindow.getComputedStyle)) {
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
    // Firefox 162 paints VPN status over an always-off base image.
    // Keep the shield glyph and leave connection and site state to Firefox.
    if (widgetId === "ipprotection-button") return "";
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
    const pinned = resolvePinnedBuiltinIconUrl(widgetId, firefoxVersion);
    return isAllowedPresentationIconUrl(pinned, "builtin") ? pinned : "";
  };

  const widgetSnapshotForMissing = (
    customizableUi: NativeRecord,
    widgetId: string,
    wrapper: NativeRecord | null,
    readPresentation = true,
  ): ToolbarWidgetSnapshot => {
    const isExtension =
      wrapper?.webExtension === true ||
      isExtensionWidgetId(customizableUi, widgetId);
    const presentationNode = readPresentation
      ? readPresentationNode(widgetId)
      : null;
    const label = readPresentation
      ? resolveWidgetLabel(
          customizableUi,
          widgetId,
          wrapper,
          presentationNode,
          isExtension,
        )
      : isExtension
        ? "Extension"
        : "Toolbar item";
    let iconUrl = "";
    if (isExtension && presentationNode) {
      const actionButton = readExtensionActionButton(presentationNode);
      iconUrl = actionButton ? readExtensionIconUrl(actionButton) : "";
    } else if (!isExtension && readPresentation) {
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
          handle: register(partNode),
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
    inventory: ReadonlySet<string>,
    customizableUi: NativeRecord,
    widgetId: string,
  ): Readonly<{ node: NativeRecord | null; widget: ToolbarWidgetSnapshot }> => {
    // Persisted/imported IDs may outlive their widgets. Never turn an arbitrary
    // native DOM ID into an action merely because Firefox can wrap it as XUL.
    const known = inventory.has(widgetId);
    const wrapper = known ? readWrapper(customizableUi, widgetId) : null;
    if (!known || hiddenInWindow(customizableUi, widgetId, wrapper)) {
      return Object.freeze({
        node: null,
        widget: widgetSnapshotForMissing(customizableUi, widgetId, null, false),
      });
    }
    const ownerWindow = requireWindow();
    const node = getDocumentElementById(ownerWindow, widgetId);
    if (!isNativeNode(node) || !isNodeConnected(node)) {
      return Object.freeze({
        node: null,
        widget: widgetSnapshotForMissing(customizableUi, widgetId, wrapper),
      });
    }
    const isExtension =
      wrapper?.webExtension === true ||
      isExtensionWidgetId(customizableUi, widgetId);
    const compoundParts = isExtension
      ? Object.freeze([])
      : readCompoundWidgetParts(customizableUi, widgetId, node);
    if (compoundParts === null) {
      return Object.freeze({
        node,
        widget: widgetSnapshotForMissing(customizableUi, widgetId, wrapper),
      });
    }
    const handle = register(node);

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

  const paletteEntryForWidgetId = (
    customizableUi: NativeRecord,
    widgetId: string,
  ): Omit<ToolbarPaletteEntrySnapshot, "token"> | null => {
    const wrapper = readWrapper(customizableUi, widgetId);
    if (hiddenInWindow(customizableUi, widgetId, wrapper)) {
      return null;
    }
    const isExtension =
      wrapper?.webExtension === true ||
      isExtensionWidgetId(customizableUi, widgetId);
    const presentationNode = readPresentationNode(widgetId);
    const actionButton =
      isExtension && presentationNode
        ? readExtensionActionButton(presentationNode)
        : null;
    const iconUrl = isExtension
      ? actionButton
        ? readExtensionIconUrl(actionButton)
        : ""
      : readBuiltinIconUrl(widgetId, presentationNode);
    const label =
      (isExtension && presentationNode && isNodeConnected(presentationNode)
        ? readExtensionLabel(presentationNode)
        : "") ||
      resolveWidgetLabel(
        customizableUi,
        widgetId,
        wrapper,
        presentationNode,
        isExtension,
      );
    return Object.freeze({
      featureGroup: "" as const,
      icon: isExtension
        ? "extension"
        : (builtinIconTokenByWidgetId.get(widgetId) ?? "generic"),
      iconUrl,
      kind: isExtension ? ("extension-action" as const) : ("built-in" as const),
      label,
    });
  };

  return {
    readWidgetEntryForId,
    paletteEntryForWidgetId,
    dispose() {
      builtinIconUrlCache = null;
      fluentLocalization = null;
    },
  };
}
