// SPDX-License-Identifier: MPL-2.0
import type {
  TabContainerColor,
  TabSharingState,
  TabSnapshot,
} from "../../app/tab-state.ts";
import { isTabContainerColor, isTabSharingState } from "../../app/tab-state.ts";
import {
  FirefoxBridgeError,
  type FirefoxBridgeBoundary,
  type FirefoxBridgeErrorContext,
  type FirefoxCapabilitySnapshot,
} from "../bridge-boundary.ts";

export const TAB_EVENT_TYPES = Object.freeze([
  "TabOpen",
  "TabClose",
  "TabSelect",
  "TabMultiSelect",
  "TabMove",
  "TabPinned",
  "TabUnpinned",
  "TabRemotenessChange",
  "TabAttrModified",
  "TabGroupCreate",
  "TabGroupRemoved",
  "TabGrouped",
  "TabUngrouped",
  "TabGroupUpdate",
  "TabGroupCollapse",
  "TabGroupExpand",
  "SplitViewCreated",
  "SplitViewRemoved",
  "SplitViewTabChange",
  "TabSplitViewActivate",
  "TabSplitViewDeactivate",
]);
export const GBROWSER_TAB_EVENT_TYPES = Object.freeze([
  "oop-browser-crashed",
  "oop-browser-buildid-mismatch",
]);
export const SNAPSHOT_ATTRIBUTES = new Set([
  "activemedia-blocked",
  "attention",
  "busy",
  "crashed",
  "image",
  "label",
  "muted",
  "multiselected",
  "pictureinpicture",
  "selected",
  "sharing",
  "soundplaying",
  "usercontextid",
]);
export const MAX_FAVICON_URL_LENGTH = 262_144;
export const MAXIMUM_SCREEN_COORDINATE = 100_000;
export const CONTEXTUAL_IDENTITY_URI =
  "resource://gre/modules/ContextualIdentityService.sys.mjs";
export const FORBIDDEN_INTERNAL_FAVICON_CHARACTER_PATTERN = /[\s"'<>\\]/u;
export const RASTER_DATA_FAVICON_PATTERN =
  /^data:image\/(?:avif|gif|jpeg|png|vnd\.microsoft\.icon|webp|x-icon);base64,[a-z0-9+/]+={0,2}$/iu;
export const CONTAINER_COLOR_ALIASES: Readonly<
  Record<string, TabContainerColor>
> = Object.freeze({
  toolbar: "gray",
  turquoise: "cyan",
});

export type NativeRecord = Record<string, unknown>;
export type NativeModuleLoader = (uri: string) => unknown;
export type NativeTab = NativeRecord & {
  getAttribute: (name: string) => unknown;
  hasAttribute: (name: string) => boolean;
};
export type NativeIdentityService = NativeRecord & {
  getPublicIdentityFromId: (userContextId: number) => unknown;
  getUserContextLabel?: (userContextId: number) => unknown;
};

export type TabsCapabilityEvaluation = Readonly<{
  cause?: unknown;
  snapshot: FirefoxCapabilitySnapshot;
}>;

export type TabsCapabilitySpecification = Readonly<{
  isAvailable: (value: unknown) => boolean;
  name: string;
  read: (window: NativeRecord) => unknown;
  symbol: string;
}>;

export const isNativeObject = (value: unknown): value is object =>
  (typeof value === "object" && value !== null) || typeof value === "function";

export const isNativeRecord = (value: unknown): value is NativeRecord =>
  typeof value === "object" && value !== null;

export function isOwnedElement(
  node: unknown,
  document: unknown,
  name: string,
): node is NativeRecord {
  return (
    isNativeRecord(node) &&
    node.localName === name &&
    node.isConnected === true &&
    node.ownerDocument === document
  );
}

export const isFunction = (
  value: unknown,
): value is (...args: unknown[]) => unknown => typeof value === "function";

export const readGBrowser = (window: NativeRecord): unknown => window.gBrowser;

export const readGBrowserMember = (
  window: NativeRecord,
  member: string,
): unknown => {
  const browser = readGBrowser(window);
  return isNativeRecord(browser) ? browser[member] : undefined;
};

export const getDocumentElementById = (
  window: NativeRecord,
  id: string,
): unknown => {
  const document = window.document;
  if (!isNativeRecord(document) || !isFunction(document.getElementById)) {
    return undefined;
  }
  return Reflect.apply(document.getElementById, document, [id]);
};

export function tabPopupPosition(
  window: NativeRecord,
  host: unknown,
  kind: "group" | "tab",
) {
  const frame = getDocumentElementById(window, "fennevia-shell-frame-host");
  if (
    !isOwnedElement(host, window.document, "button") ||
    host.disabled === true ||
    !isFunction(host.matches) ||
    !host.matches(
      kind === "group"
        ? 'button[data-fennevia-tab-group][data-fennevia-action="toggle-tab-group"]'
        : 'button[data-fennevia-tab][role="tab"]',
    ) ||
    !isNativeRecord(frame) ||
    typeof frame.namespaceURI !== "string" ||
    host.namespaceURI !== frame.namespaceURI ||
    !isFunction(frame.contains) ||
    !frame.contains(host) ||
    !isFunction(host.getBoundingClientRect) ||
    !isFunction(host.closest)
  )
    return null;
  const rect = host.getBoundingClientRect();
  if (
    !isNativeRecord(rect) ||
    typeof rect.width !== "number" ||
    !(rect.width > 0) ||
    typeof rect.height !== "number" ||
    !(rect.height > 0)
  )
    return null;
  const edge = host.closest("[data-fennevia-surface-root]");
  if (!isNativeRecord(edge) || !isFunction(edge.getAttribute)) return null;
  switch (edge.getAttribute("data-fennevia-edge")) {
    case "top":
      return "after_start";
    case "bottom":
      return "before_start";
    case "left":
      return "end_before";
    case "right":
      return "start_before";
    default:
      return null;
  }
}

export const isNativeTabContextMenu = (value: unknown): value is NativeRecord =>
  isNativeRecord(value) &&
  isFunction(value.openPopup) &&
  isFunction(value.moveTo) &&
  isFunction(value.addEventListener) &&
  isFunction(value.removeEventListener);

export const isNativeEventTarget = (value: unknown): value is NativeRecord =>
  isNativeRecord(value) &&
  isFunction(value.addEventListener) &&
  isFunction(value.removeEventListener);

export const tabsCapabilitySpecifications: readonly TabsCapabilitySpecification[] =
  Object.freeze([
    Object.freeze({
      isAvailable: Array.isArray,
      name: "firefox.open-tabs",
      read: (window: NativeRecord) => readGBrowserMember(window, "openTabs"),
      symbol: "window.gBrowser.openTabs",
    }),
    Object.freeze({
      isAvailable: isNativeObject,
      name: "firefox.selected-tab",
      read: (window: NativeRecord) => readGBrowserMember(window, "selectedTab"),
      symbol: "window.gBrowser.selectedTab",
    }),
    Object.freeze({
      isAvailable: isNativeEventTarget,
      name: "firefox.tab-crash-events",
      read: readGBrowser,
      symbol: "window.gBrowser.addEventListener.removeEventListener",
    }),
    ...[
      ["add-tab", "addTrustedTab"],
      ["remove-tab", "removeTab"],
      ["pin-tab", "pinTab"],
      ["unpin-tab", "unpinTab"],
      ["move-tab", "moveTabTo"],
      ["adopt-tab", "adoptTab"],
      ["detach-tab", "replaceTabWithWindow"],
      ["translate-tab-context-menu", "translateTabContextMenu"],
      ["add-to-multi-selected-tabs", "addToMultiSelectedTabs"],
      ["remove-from-multi-selected-tabs", "removeFromMultiSelectedTabs"],
      ["add-range-to-multi-selected-tabs", "addRangeToMultiSelectedTabs"],
      ["clear-multi-selected-tabs", "clearMultiSelectedTabs"],
      ["lock-clear-multi-selection-once", "lockClearMultiSelectionOnce"],
      ["unlock-clear-multi-selection", "unlockClearMultiSelection"],
      ["remove-multi-selected-tabs", "removeMultiSelectedTabs"],
      [
        "toggle-mute-audio-on-multi-selected-tabs",
        "toggleMuteAudioOnMultiSelectedTabs",
      ],
      ["pin-multi-selected-tabs", "pinMultiSelectedTabs"],
      ["unpin-multi-selected-tabs", "unpinMultiSelectedTabs"],
      ["detach-tabs", "replaceTabsWithWindow"],
    ].map(([name, member]) =>
      Object.freeze({
        isAvailable: isFunction,
        name: `firefox.${name}`,
        read: (window: NativeRecord) => readGBrowserMember(window, member),
        symbol: `window.gBrowser.${member}`,
      }),
    ),
    Object.freeze({
      isAvailable: Array.isArray,
      name: "firefox.selected-tabs",
      read: (window: NativeRecord) =>
        readGBrowserMember(window, "selectedTabs"),
      symbol: "window.gBrowser.selectedTabs",
    }),
    Object.freeze({
      isAvailable: isNativeObject,
      name: "firefox.last-multi-selected-tab",
      read: (window: NativeRecord) =>
        readGBrowserMember(window, "lastMultiSelectedTab"),
      symbol: "window.gBrowser.lastMultiSelectedTab",
    }),
    Object.freeze({
      isAvailable: (value: unknown) =>
        typeof value === "string" && value.length > 0 && value.length <= 2048,
      name: "firefox.new-tab-url",
      read: (window: NativeRecord) => window.BROWSER_NEW_TAB_URL,
      symbol: "window.BROWSER_NEW_TAB_URL",
    }),
    Object.freeze({
      isAvailable: isNativeTabContextMenu,
      name: "firefox.tab-context-menu",
      read: (window: NativeRecord) =>
        getDocumentElementById(window, "tabContextMenu"),
      symbol: "document.tabContextMenu.openPopup.moveTo",
    }),
  ]);

export const evaluateTabsCapabilities = (
  window: NativeRecord,
): readonly TabsCapabilityEvaluation[] =>
  Object.freeze(
    tabsCapabilitySpecifications.map((specification) => {
      let available = false;
      let cause: unknown;
      try {
        available = specification.isAvailable(specification.read(window));
      } catch (error) {
        cause = error;
      }
      return Object.freeze({
        ...(cause === undefined ? {} : { cause }),
        snapshot: Object.freeze({
          available,
          name: specification.name,
          requirement: "required" as const,
          symbol: specification.symbol,
        }),
      });
    }),
  );

export const getErrorContext = (
  boundary: FirefoxBridgeBoundary,
): FirefoxBridgeErrorContext => {
  const snapshot = boundary.snapshot();
  return Object.freeze({
    buildId: snapshot.buildId,
    firefoxVersion: snapshot.firefoxVersion,
    windowKind: snapshot.windowKind,
  });
};

export const createTabsError = (
  boundary: FirefoxBridgeBoundary,
  code: string,
  phase: string,
  symbol: string,
  cause?: unknown,
): FirefoxBridgeError =>
  new FirefoxBridgeError({
    cause,
    code,
    context: getErrorContext(boundary),
    phase,
    symbol,
  });

export const asNativeTab = (
  boundary: FirefoxBridgeBoundary,
  candidate: unknown,
): NativeTab => {
  if (
    !isNativeRecord(candidate) ||
    typeof candidate.getAttribute !== "function" ||
    typeof candidate.hasAttribute !== "function"
  ) {
    throw createTabsError(
      boundary,
      "FENNEVIA_FIREFOX_TAB_SHAPE_INVALID",
      "firefox-tabs-snapshot",
      "MozTabbrowserTab.getAttribute",
    );
  }
  return candidate as NativeTab;
};

export const sanitizeFaviconUrl = (candidate: unknown): string | undefined => {
  if (typeof candidate !== "string" || candidate.length === 0) {
    return undefined;
  }
  if (
    candidate.length <= 2048 &&
    (candidate.startsWith("chrome://") ||
      candidate.startsWith("resource://") ||
      candidate.startsWith("moz-remote-image:")) &&
    !FORBIDDEN_INTERNAL_FAVICON_CHARACTER_PATTERN.test(candidate)
  ) {
    return candidate;
  }
  if (
    candidate.length <= MAX_FAVICON_URL_LENGTH &&
    RASTER_DATA_FAVICON_PATTERN.test(candidate)
  ) {
    return candidate;
  }
  return undefined;
};

export const sameTabSnapshot = (
  tab: TabSnapshot | undefined,
  candidate: TabSnapshot,
): boolean => {
  return (
    tab !== undefined &&
    tab.id === candidate.id &&
    tab.title === candidate.title &&
    tab.selected === candidate.selected &&
    tab.multiselected === candidate.multiselected &&
    tab.pinned === candidate.pinned &&
    tab.loading === candidate.loading &&
    tab.faviconUrl === candidate.faviconUrl &&
    tab.audio === candidate.audio &&
    tab.attention === candidate.attention &&
    tab.crashed === candidate.crashed &&
    tab.pictureInPicture === candidate.pictureInPicture &&
    tab.sharing === candidate.sharing &&
    tab.group?.id === candidate.group?.id &&
    tab.group?.label === candidate.group?.label &&
    tab.group?.color === candidate.group?.color &&
    tab.group?.collapsed === candidate.group?.collapsed &&
    tab.group?.canToggle === candidate.group?.canToggle &&
    tab.group?.canAdd === candidate.group?.canAdd &&
    tab.group?.canMove === candidate.group?.canMove &&
    tab.group?.canEdit === candidate.group?.canEdit &&
    tab.group?.visible === candidate.group?.visible &&
    tab.split?.id === candidate.split?.id &&
    tab.split?.side === candidate.split?.side &&
    tab.split?.active === candidate.split?.active &&
    tab.split?.canUnsplit === candidate.split?.canUnsplit &&
    tab.container?.color === candidate.container?.color &&
    tab.container?.label === candidate.container?.label
  );
};

export const isRelevantAttributeEvent = (event: unknown): boolean => {
  if (!isNativeRecord(event) || !isNativeRecord(event.detail)) {
    return true;
  }
  const changed = event.detail.changed;
  if (
    !Array.isArray(changed) ||
    changed.some((value) => typeof value !== "string")
  ) {
    return true;
  }
  return changed.some((attribute) => SNAPSHOT_ATTRIBUTES.has(attribute));
};

export const resolveContainerColor = (
  value: unknown,
): TabContainerColor | undefined => {
  if (typeof value !== "string" || value.length === 0) {
    return undefined;
  }
  const resolved = CONTAINER_COLOR_ALIASES[value] ?? value;
  return isTabContainerColor(resolved) ? resolved : undefined;
};

export const resolveTabSharingState = (
  value: unknown,
): TabSharingState | undefined =>
  isTabSharingState(value) ? value : undefined;

export const isTabContextMenuEvent = (
  event: unknown,
  menu: NativeRecord,
): boolean => {
  if (!isNativeRecord(event)) {
    return true;
  }
  if (event.target === undefined) {
    return true;
  }
  return (
    event.target === menu ||
    (isNativeRecord(event.target) && event.target.id === "tabContextMenu")
  );
};
