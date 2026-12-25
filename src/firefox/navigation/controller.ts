// SPDX-License-Identifier: MPL-2.0
import type {
  AddressPopupOpenRequest,
  AddressSubmissionModifiers,
  AddressSubmissionResult,
  BrowserNavigationBridge,
  ConnectionSecurityState,
  NavigationPointerGesture,
  NavigationSnapshot,
  NavigationStateEvent,
  TrackingProtectionState,
} from "../../app/navigation-state.ts";
import {
  copyAddressSubmissionModifiers,
  copyNavigationPointerGesture,
  maximumNavigationAddressLength,
  maximumNavigationDisplayUriLength,
  maximumNavigationTitleLength,
} from "../../app/navigation-state.ts";
import {
  FirefoxBridgeError,
  createIdempotentDisposer,
  isFirefoxBridgeError,
  type FirefoxBridgeBoundary,
  type FirefoxCapabilitySnapshot,
  type IdempotentDisposer,
} from "../bridge-boundary.ts";
import {
  COMMANDS,
  NAVIGATION_TAB_EVENT_TYPES,
  OPEN_LOCATION_COMMAND_ID,
  OPEN_LOCATION_KEY_ID,
  SHELL_HEALTH_ATTRIBUTE,
  ADDRESS_POPUP_OPEN_REQUEST,
  ACCEPTED_ADDRESS_SUBMISSION,
  EMPTY_ADDRESS_SUBMISSION,
  LONG_ADDRESS_SUBMISSION,
  UNSAFE_ADDRESS_SUBMISSION,
  EXECUTABLE_SCHEME_PATTERN,
  HIDDEN_COMMITTED_LOCATIONS,
  CONNECTION_SECURITY_MAP,
  getCommandSymbol,
  isNativeRecord,
  isFunction,
  readDocumentElement,
  readDocumentCommand,
  isCommand,
  isUrlbar,
  isIdentityHandler,
  isProtectionsHandler,
  isContentBlockingAllowList,
  isSelectedBrowserNavigationShape,
  isCurrentUri,
  evaluateNavigationCapabilities,
  createNavigationError,
  snapshotsEqual,
  isRelevantTabAttributeEvent,
} from "./support.ts";
import type {
  NativeRecord,
  NativeCommand,
  NativeUrlbar,
  NativeIdentityHandler,
  NativeProtectionsHandler,
  NativeContentBlockingAllowList,
  NativeTab,
  NativeMutationObserver,
  NativeMutationObserverConstructor,
} from "./support.ts";

export type FirefoxNavigationBridgeController = Readonly<{
  assertRequiredCapabilities: () => readonly FirefoxCapabilitySnapshot[];
  dispose: () => boolean;
  navigation: BrowserNavigationBridge;
  snapshot: () => Readonly<{
    addressPopupSubscriberCount: number;
    disposed: boolean;
    failed: boolean;
    revision: number;
    subscriberCount: number;
  }>;
}>;

export function createFirefoxNavigationBridge({
  boundary,
  onError,
  window,
}: Readonly<{
  boundary: FirefoxBridgeBoundary;
  onError: (error: unknown) => void;
  window: unknown;
}>): FirefoxNavigationBridgeController {
  boundary.assertOwnsWindow(window);
  if (!isNativeRecord(window) || typeof onError !== "function") {
    throw createNavigationError(
      boundary,
      "FENNEVIA_FIREFOX_NAVIGATION_OPTIONS_INVALID",
      "firefox-navigation-create",
      "window",
    );
  }

  let nativeWindow: NativeRecord | null = window;
  let disposed = false;
  let failedError: FirefoxBridgeError | null = null;
  let revision = 0;
  let currentSnapshot: NavigationSnapshot = Object.freeze({
    addressValue: "",
    canGoBack: false,
    canGoForward: false,
    connectionSecurity: "unavailable",
    displayUri: "",
    editableAddressValue: "",
    loading: false,
    title: "",
    trackingProtection: "unavailable",
  });
  let commandObserver: NativeMutationObserver | null = null;
  let progressListenerRegistered = false;
  const listenerDisposers: IdempotentDisposer[] = [];
  const subscribers = new Set<(event: NavigationStateEvent) => void>();
  const addressPopupSubscribers = new Set<
    (request: AddressPopupOpenRequest) => boolean
  >();

  const requireWindow = (): NativeRecord => {
    if (disposed || !nativeWindow) {
      throw createNavigationError(
        boundary,
        "FENNEVIA_FIREFOX_NAVIGATION_DISPOSED",
        "firefox-navigation-access",
        "window.gBrowser.selectedBrowser",
      );
    }
    if (failedError) {
      throw failedError;
    }
    boundary.assertOwnsWindow(nativeWindow);
    return nativeWindow;
  };

  const requireGBrowser = (): NativeRecord => {
    const browser = requireWindow().gBrowser;
    if (!isNativeRecord(browser)) {
      throw createNavigationError(
        boundary,
        "FENNEVIA_FIREFOX_NAVIGATION_CAPABILITY_MISSING",
        "firefox-navigation-capability",
        "window.gBrowser",
      );
    }
    return browser;
  };

  const requireSelectedBrowser = (): NativeRecord => {
    const selectedBrowser = requireGBrowser().selectedBrowser;
    if (!isSelectedBrowserNavigationShape(selectedBrowser)) {
      throw createNavigationError(
        boundary,
        "FENNEVIA_FIREFOX_NAVIGATION_CAPABILITY_MISSING",
        "firefox-navigation-snapshot",
        "window.gBrowser.selectedBrowser.canGoBack",
      );
    }
    return selectedBrowser;
  };

  const requireSelectedTab = (): NativeTab => {
    const selectedTab = requireGBrowser().selectedTab;
    if (!isNativeRecord(selectedTab) || !isFunction(selectedTab.getAttribute)) {
      throw createNavigationError(
        boundary,
        "FENNEVIA_FIREFOX_NAVIGATION_CAPABILITY_MISSING",
        "firefox-navigation-snapshot",
        "window.gBrowser.selectedTab.getAttribute",
      );
    }
    return selectedTab as NativeTab;
  };

  const requireCommand = (id: string): NativeCommand => {
    const command = readDocumentCommand(requireWindow(), id);
    if (!isCommand(command)) {
      throw createNavigationError(
        boundary,
        "FENNEVIA_FIREFOX_NAVIGATION_CAPABILITY_MISSING",
        "firefox-navigation-command",
        getCommandSymbol(id),
      );
    }
    return command;
  };

  const requireUrlbar = (): NativeUrlbar => {
    const urlbar = requireWindow().gURLBar;
    if (!isUrlbar(urlbar)) {
      throw createNavigationError(
        boundary,
        "FENNEVIA_FIREFOX_NAVIGATION_CAPABILITY_MISSING",
        "firefox-navigation-capability",
        "window.gURLBar.handleCommand",
      );
    }
    return urlbar;
  };

  const requireIdentityHandler = (): NativeIdentityHandler => {
    const handler = requireWindow().gIdentityHandler;
    if (!isIdentityHandler(handler)) {
      throw createNavigationError(
        boundary,
        "FENNEVIA_FIREFOX_NAVIGATION_CAPABILITY_MISSING",
        "firefox-navigation-snapshot",
        "window.gIdentityHandler.getConnectionSecurityInformation",
      );
    }
    return handler;
  };

  const requireProtectionsHandler = (): NativeProtectionsHandler => {
    const handler = requireWindow().gProtectionsHandler;
    if (!isProtectionsHandler(handler)) {
      throw createNavigationError(
        boundary,
        "FENNEVIA_FIREFOX_NAVIGATION_CAPABILITY_MISSING",
        "firefox-navigation-snapshot",
        "window.gProtectionsHandler.onContentBlockingEvent",
      );
    }
    return handler;
  };

  const requireContentBlockingAllowList =
    (): NativeContentBlockingAllowList => {
      const allowList = requireWindow().ContentBlockingAllowList;
      if (!isContentBlockingAllowList(allowList)) {
        throw createNavigationError(
          boundary,
          "FENNEVIA_FIREFOX_NAVIGATION_CAPABILITY_MISSING",
          "firefox-navigation-snapshot",
          "window.ContentBlockingAllowList.canHandle",
        );
      }
      return allowList;
    };

  const assertRequiredCapabilities = () => {
    const evaluations = evaluateNavigationCapabilities(requireWindow());
    const missing = evaluations.find(
      (evaluation) => !evaluation.snapshot.available,
    );
    if (missing) {
      throw createNavigationError(
        boundary,
        "FENNEVIA_FIREFOX_NAVIGATION_CAPABILITY_MISSING",
        "firefox-navigation-capability",
        missing.snapshot.symbol,
        missing.cause,
      );
    }
    return Object.freeze(evaluations.map((evaluation) => evaluation.snapshot));
  };

  const readCommandEnabled = (id: string): boolean => {
    const command = requireCommand(id);
    return !Reflect.apply(command.hasAttribute, command, ["disabled"]);
  };

  const readCurrentUri = (selectedBrowser: NativeRecord): string => {
    const uri = selectedBrowser.currentURI;
    if (!isCurrentUri(uri)) {
      throw createNavigationError(
        boundary,
        "FENNEVIA_FIREFOX_NAVIGATION_CAPABILITY_MISSING",
        "firefox-navigation-snapshot",
        "window.gBrowser.selectedBrowser.currentURI.displaySpec",
      );
    }
    const candidate =
      typeof uri.displaySpec === "string" ? uri.displaySpec : uri.spec;
    return String(candidate ?? "").slice(0, maximumNavigationDisplayUriLength);
  };

  const readAddressValues = (
    displayUri: string,
  ): Readonly<{
    addressValue: string;
    editableAddressValue: string;
  }> => {
    if (HIDDEN_COMMITTED_LOCATIONS.has(displayUri)) {
      return Object.freeze({ addressValue: "", editableAddressValue: "" });
    }
    const urlbar = requireUrlbar();
    const proxyState = Reflect.apply(urlbar.getAttribute, urlbar, [
      "pageproxystate",
    ]);
    const addressValue = proxyState === "valid" ? urlbar.value : displayUri;
    const editableAddressValue =
      proxyState === "valid" ? urlbar.untrimmedValue : displayUri;
    return Object.freeze({
      addressValue: addressValue.slice(0, maximumNavigationAddressLength),
      editableAddressValue: editableAddressValue.slice(
        0,
        maximumNavigationAddressLength,
      ),
    });
  };

  const readConnectionSecurity = (): ConnectionSecurityState => {
    const handler = requireIdentityHandler();
    const nativeState = Reflect.apply(
      handler.getConnectionSecurityInformation,
      handler,
      [],
    );
    return typeof nativeState === "string"
      ? (CONNECTION_SECURITY_MAP[nativeState] ?? "unavailable")
      : "unavailable";
  };

  const readTrackingProtection = (
    selectedBrowser: NativeRecord,
  ): TrackingProtectionState => {
    const allowList = requireContentBlockingAllowList();
    if (
      Reflect.apply(allowList.canHandle, allowList, [selectedBrowser]) !== true
    ) {
      return "unavailable";
    }
    const handler = requireProtectionsHandler();
    if (
      typeof handler.hasException !== "boolean" ||
      typeof handler.anyBlocking !== "boolean" ||
      typeof handler.anyDetected !== "boolean"
    ) {
      return "unavailable";
    }
    if (handler.hasException) {
      return "exception";
    }
    if (handler.anyBlocking) {
      return "blocking";
    }
    return handler.anyDetected ? "detected" : "no-trackers-detected";
  };

  const readSnapshot = (): NavigationSnapshot => {
    const selectedBrowser = requireSelectedBrowser();
    const selectedTab = requireSelectedTab();
    const displayUri = readCurrentUri(selectedBrowser);
    const addressValues = readAddressValues(displayUri);
    return Object.freeze({
      addressValue: addressValues.addressValue,
      canGoBack: readCommandEnabled(COMMANDS.back.id),
      canGoForward: readCommandEnabled(COMMANDS.forward.id),
      connectionSecurity: readConnectionSecurity(),
      displayUri,
      editableAddressValue: addressValues.editableAddressValue,
      loading: readCommandEnabled(COMMANDS.stop.id),
      title: String(
        Reflect.apply(selectedTab.getAttribute, selectedTab, ["label"]) ?? "",
      ).slice(0, maximumNavigationTitleLength),
      trackingProtection: readTrackingProtection(selectedBrowser),
    });
  };

  const notifySubscribers = (): void => {
    const event: NavigationStateEvent = Object.freeze({
      revision,
      snapshot: currentSnapshot,
      type: "snapshot",
    });
    for (const listener of Array.from(subscribers)) {
      try {
        listener(event);
      } catch (error) {
        onError(
          createNavigationError(
            boundary,
            "FENNEVIA_FIREFOX_NAVIGATION_SUBSCRIBER_FAILED",
            "firefox-navigation-notify",
            "navigation.subscribe",
            error,
          ),
        );
      }
    }
  };

  const reconcile = (notify: boolean): boolean => {
    const nextSnapshot = readSnapshot();
    if (snapshotsEqual(currentSnapshot, nextSnapshot) && revision > 0) {
      return false;
    }
    currentSnapshot = nextSnapshot;
    revision += 1;
    if (notify) {
      notifySubscribers();
    }
    return true;
  };

  const reportNativeEventFailure = (error: unknown, symbol: string): void => {
    failedError = isFirefoxBridgeError(error)
      ? error
      : createNavigationError(
          boundary,
          "FENNEVIA_FIREFOX_NAVIGATION_EVENT_FAILED",
          "firefox-navigation-event",
          symbol,
          error,
        );
    onError(failedError);
  };

  const handleNativeUpdate = (symbol: string): void => {
    if (disposed || failedError) {
      return;
    }
    try {
      reconcile(true);
    } catch (error) {
      reportNativeEventFailure(error, symbol);
    }
  };

  const handleProgressUpdate = (
    browser: unknown,
    webProgress: unknown,
    symbol: string,
  ): void => {
    if (disposed || failedError) {
      return;
    }
    try {
      if (
        browser === requireGBrowser().selectedBrowser &&
        isNativeRecord(webProgress) &&
        webProgress.isTopLevel === true
      ) {
        reconcile(true);
      }
    } catch (error) {
      reportNativeEventFailure(error, symbol);
    }
  };

  const progressListener = Object.freeze({
    onLocationChange(browser: unknown, webProgress: unknown): void {
      handleProgressUpdate(
        browser,
        webProgress,
        "window.gBrowser.onLocationChange",
      );
    },

    onStateChange(browser: unknown, webProgress: unknown): void {
      handleProgressUpdate(
        browser,
        webProgress,
        "window.gBrowser.onStateChange",
      );
    },

    onSecurityChange(browser: unknown, webProgress: unknown): void {
      handleProgressUpdate(
        browser,
        webProgress,
        "window.gBrowser.onSecurityChange",
      );
    },

    onContentBlockingEvent(browser: unknown, webProgress: unknown): void {
      handleProgressUpdate(
        browser,
        webProgress,
        "window.gBrowser.onContentBlockingEvent",
      );
    },
  });

  const createCommandEvent = (
    gesture: NavigationPointerGesture,
  ): NativeRecord => ({
    altKey: gesture.altKey,
    button: gesture.button,
    ctrlKey: gesture.ctrlKey,
    metaKey: gesture.metaKey,
    preventDefault() {},
    shiftKey: gesture.shiftKey,
  });

  const invokeBrowserCommand = (
    methodName: string,
    gesture?: NavigationPointerGesture,
  ): boolean => {
    const currentWindow = requireWindow();
    const commands = currentWindow.BrowserCommands;
    const method = isNativeRecord(commands) ? commands[methodName] : undefined;
    if (!isFunction(method)) {
      throw createNavigationError(
        boundary,
        "FENNEVIA_FIREFOX_NAVIGATION_CAPABILITY_MISSING",
        "firefox-navigation-action",
        `window.BrowserCommands.${methodName}`,
      );
    }
    try {
      Reflect.apply(
        method,
        commands,
        gesture === undefined ? [] : [createCommandEvent(gesture)],
      );
      return true;
    } catch (error) {
      throw createNavigationError(
        boundary,
        "FENNEVIA_FIREFOX_NAVIGATION_ACTION_FAILED",
        "firefox-navigation-action",
        `window.BrowserCommands.${methodName}`,
        error,
      );
    }
  };

  const invokeCommand = (
    action: keyof typeof COMMANDS,
    requireEnabled = true,
    gesture?: NavigationPointerGesture,
  ): boolean => {
    const specification = COMMANDS[action];
    requireSelectedBrowser();
    const command = requireCommand(specification.id);
    if (
      requireEnabled &&
      Boolean(Reflect.apply(command.hasAttribute, command, ["disabled"]))
    ) {
      return false;
    }
    return invokeBrowserCommand(specification.method, gesture);
  };

  const createEnterEvent = (
    keys: AddressSubmissionModifiers,
  ): KeyboardEvent => {
    const view = requireWindow();
    const keyboardEvent = view.KeyboardEvent;
    if (!isFunction(keyboardEvent)) {
      throw createNavigationError(
        boundary,
        "FENNEVIA_FIREFOX_NAVIGATION_CAPABILITY_MISSING",
        "firefox-address-submit",
        "window.KeyboardEvent",
      );
    }
    try {
      // Firefox checks the event class for Alt+Enter and VK_RETURN for
      // Ctrl+Enter. Pass it only to handleCommand, never dispatch it.
      return Reflect.construct(keyboardEvent, [
        "keydown",
        { ...keys, key: "Enter", code: "Enter", keyCode: 13, view },
      ]);
    } catch (error) {
      throw createNavigationError(
        boundary,
        "FENNEVIA_FIREFOX_ADDRESS_SUBMISSION_FAILED",
        "firefox-address-submit",
        "window.KeyboardEvent",
        error,
      );
    }
  };

  const submitAddress = (
    value: string,
    modifiers?: AddressSubmissionModifiers,
  ): AddressSubmissionResult => {
    if (typeof value !== "string") {
      return EMPTY_ADDRESS_SUBMISSION;
    }
    if (value.length > maximumNavigationAddressLength) {
      return LONG_ADDRESS_SUBMISSION;
    }
    if (value.trim().length === 0) {
      return EMPTY_ADDRESS_SUBMISSION;
    }
    if (EXECUTABLE_SCHEME_PATTERN.test(value)) {
      return UNSAFE_ADDRESS_SUBMISSION;
    }
    const keys = copyAddressSubmissionModifiers(modifiers);
    requireSelectedBrowser();
    const urlbar = requireUrlbar();
    const event = keys && createEnterEvent(keys);
    try {
      urlbar.value = value;
      Reflect.apply(urlbar.handleCommand, urlbar, event ? [event] : []);
      return ACCEPTED_ADDRESS_SUBMISSION;
    } catch (error) {
      throw createNavigationError(
        boundary,
        "FENNEVIA_FIREFOX_ADDRESS_SUBMISSION_FAILED",
        "firefox-address-submit",
        "window.gURLBar.handleCommand",
        error,
      );
    }
  };

  const isShellHealthy = (): boolean => {
    const root = readDocumentElement(requireWindow());
    return (
      isNativeRecord(root) &&
      isFunction(root.hasAttribute) &&
      Boolean(Reflect.apply(root.hasAttribute, root, [SHELL_HEALTH_ATTRIBUTE]))
    );
  };

  const isCtrlLCommand = (event: unknown): boolean => {
    if (!isNativeRecord(event) || !isNativeRecord(event.sourceEvent)) {
      return false;
    }
    const sourceTarget = event.sourceEvent.target;
    return (
      isNativeRecord(sourceTarget) && sourceTarget.id === OPEN_LOCATION_KEY_ID
    );
  };

  const handleOpenLocationCommand = (event: unknown): void => {
    if (disposed || failedError) {
      return;
    }
    try {
      if (
        !isShellHealthy() ||
        !isCtrlLCommand(event) ||
        addressPopupSubscribers.size === 0
      ) {
        return;
      }
      reconcile(true);
      let handled = false;
      for (const listener of Array.from(addressPopupSubscribers)) {
        handled = listener(ADDRESS_POPUP_OPEN_REQUEST) === true || handled;
      }
      if (!handled || !isNativeRecord(event)) {
        return;
      }
      if (isFunction(event.preventDefault)) {
        Reflect.apply(event.preventDefault, event, []);
      }
      if (isFunction(event.stopPropagation)) {
        Reflect.apply(event.stopPropagation, event, []);
      }
    } catch (error) {
      reportNativeEventFailure(
        error,
        getCommandSymbol(OPEN_LOCATION_COMMAND_ID),
      );
    }
  };

  const publicBridge: BrowserNavigationBridge = Object.freeze({
    back: (gesture?: NavigationPointerGesture) =>
      invokeCommand(
        "back",
        true,
        gesture === undefined
          ? undefined
          : copyNavigationPointerGesture(gesture),
      ),
    focusContent(): boolean {
      const selectedBrowser = requireSelectedBrowser();
      const focus = selectedBrowser.focus;
      if (!isFunction(focus)) {
        throw createNavigationError(
          boundary,
          "FENNEVIA_FIREFOX_NAVIGATION_CAPABILITY_MISSING",
          "firefox-navigation-focus",
          "window.gBrowser.selectedBrowser.focus",
        );
      }
      try {
        Reflect.apply(focus, selectedBrowser, []);
        return true;
      } catch (error) {
        throw createNavigationError(
          boundary,
          "FENNEVIA_FIREFOX_NAVIGATION_FOCUS_FAILED",
          "firefox-navigation-focus",
          "window.gBrowser.selectedBrowser.focus",
          error,
        );
      }
    },
    forward: (gesture?: NavigationPointerGesture) =>
      invokeCommand(
        "forward",
        true,
        gesture === undefined
          ? undefined
          : copyNavigationPointerGesture(gesture),
      ),
    home(gesture?: NavigationPointerGesture): boolean {
      requireSelectedBrowser();
      return invokeBrowserCommand(
        "home",
        gesture === undefined
          ? undefined
          : copyNavigationPointerGesture(gesture),
      );
    },
    newTab: () => invokeCommand("newTab", false),
    reload(gesture?: NavigationPointerGesture): boolean {
      if (gesture !== undefined) {
        requireSelectedBrowser();
        return invokeBrowserCommand(
          "reloadOrDuplicate",
          copyNavigationPointerGesture(gesture),
        );
      }
      return invokeCommand("reload");
    },

    reloadOrStop(): "reload" | "stop" {
      const action = readCommandEnabled(COMMANDS.stop.id) ? "stop" : "reload";
      invokeCommand(action);
      return action;
    },

    snapshot(): NavigationSnapshot {
      requireWindow();
      return currentSnapshot;
    },

    stop: () => invokeCommand("stop"),
    submitAddress,

    subscribe(listener: (event: NavigationStateEvent) => void): () => boolean {
      requireWindow();
      if (typeof listener !== "function") {
        throw createNavigationError(
          boundary,
          "FENNEVIA_FIREFOX_NAVIGATION_LISTENER_INVALID",
          "firefox-navigation-subscribe",
          "navigation.subscribe",
        );
      }
      subscribers.add(listener);
      return createIdempotentDisposer(() => {
        subscribers.delete(listener);
      });
    },

    subscribeAddressPopupOpen(
      listener: (request: AddressPopupOpenRequest) => boolean,
    ): () => boolean {
      requireWindow();
      if (typeof listener !== "function") {
        throw createNavigationError(
          boundary,
          "FENNEVIA_FIREFOX_ADDRESS_POPUP_LISTENER_INVALID",
          "firefox-address-popup-subscribe",
          "navigation.subscribeAddressPopupOpen",
        );
      }
      addressPopupSubscribers.add(listener);
      return createIdempotentDisposer(() => {
        addressPopupSubscribers.delete(listener);
      });
    },
  });

  try {
    boundary.assertRequiredCapabilities();
    assertRequiredCapabilities();
    reconcile(false);

    const tabContainer = requireGBrowser().tabContainer;
    for (const eventType of NAVIGATION_TAB_EVENT_TYPES) {
      listenerDisposers.push(
        boundary.subscribe(tabContainer, eventType, (event) => {
          if (disposed || failedError) {
            return;
          }
          try {
            if (eventType === "TabAttrModified") {
              if (
                isNativeRecord(event) &&
                event.target !== requireGBrowser().selectedTab
              ) {
                return;
              }
              if (!isRelevantTabAttributeEvent(event)) {
                return;
              }
            }
            reconcile(true);
          } catch (error) {
            reportNativeEventFailure(
              error,
              `window.gBrowser.tabContainer.${eventType}`,
            );
          }
        }),
      );
    }

    listenerDisposers.push(
      boundary.subscribe(
        requireCommand(OPEN_LOCATION_COMMAND_ID),
        "command",
        handleOpenLocationCommand,
      ),
    );

    const browser = requireGBrowser();
    Reflect.apply(
      browser.addTabsProgressListener as (...args: unknown[]) => unknown,
      browser,
      [progressListener],
    );
    progressListenerRegistered = true;

    const Observer = requireWindow()
      .MutationObserver as NativeMutationObserverConstructor;
    commandObserver = new Observer(() => {
      handleNativeUpdate("document.command.disabled");
    });
    for (const { id } of Object.values(COMMANDS)) {
      commandObserver.observe(requireCommand(id), {
        attributeFilter: ["disabled"],
        attributes: true,
      });
    }
  } catch (error) {
    disposed = true;
    let cleanupError: unknown;
    try {
      commandObserver?.disconnect();
    } catch (candidate) {
      cleanupError ??= candidate;
    }
    commandObserver = null;
    if (progressListenerRegistered && nativeWindow) {
      try {
        const browser = isNativeRecord(nativeWindow.gBrowser)
          ? nativeWindow.gBrowser
          : null;
        if (browser && isFunction(browser.removeTabsProgressListener)) {
          Reflect.apply(browser.removeTabsProgressListener, browser, [
            progressListener,
          ]);
        }
      } catch (candidate) {
        cleanupError ??= candidate;
      }
    }
    progressListenerRegistered = false;
    for (const disposeListener of listenerDisposers.reverse()) {
      try {
        disposeListener();
      } catch (candidate) {
        cleanupError ??= candidate;
      }
    }
    nativeWindow = null;
    if (cleanupError !== undefined) {
      onError(
        createNavigationError(
          boundary,
          "FENNEVIA_FIREFOX_NAVIGATION_DISPOSE_FAILED",
          "firefox-navigation-dispose",
          "window.gBrowser.removeTabsProgressListener",
          cleanupError,
        ),
      );
    }
    throw error;
  }

  return Object.freeze({
    assertRequiredCapabilities,

    dispose(): boolean {
      if (disposed) {
        return false;
      }
      disposed = true;
      let firstError: unknown;
      try {
        commandObserver?.disconnect();
      } catch (error) {
        firstError ??= error;
      }
      commandObserver = null;
      if (progressListenerRegistered && nativeWindow) {
        try {
          const browser = isNativeRecord(nativeWindow.gBrowser)
            ? nativeWindow.gBrowser
            : null;
          if (!browser || !isFunction(browser.removeTabsProgressListener)) {
            throw new TypeError(
              "FENNEVIA_FIREFOX_NAVIGATION_PROGRESS_DISPOSER_INVALID",
            );
          }
          Reflect.apply(browser.removeTabsProgressListener, browser, [
            progressListener,
          ]);
        } catch (error) {
          firstError ??= error;
        }
      }
      progressListenerRegistered = false;
      for (const disposeListener of listenerDisposers.reverse()) {
        try {
          disposeListener();
        } catch (error) {
          firstError ??= error;
        }
      }
      listenerDisposers.length = 0;
      subscribers.clear();
      addressPopupSubscribers.clear();
      nativeWindow = null;
      if (firstError !== undefined) {
        throw createNavigationError(
          boundary,
          "FENNEVIA_FIREFOX_NAVIGATION_DISPOSE_FAILED",
          "firefox-navigation-dispose",
          "window.gBrowser.removeTabsProgressListener",
          firstError,
        );
      }
      return true;
    },

    navigation: publicBridge,

    snapshot() {
      return Object.freeze({
        addressPopupSubscriberCount: addressPopupSubscribers.size,
        disposed,
        failed: failedError !== null,
        revision,
        subscriberCount: subscribers.size,
      });
    },
  });
}
