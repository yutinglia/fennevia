// SPDX-License-Identifier: MPL-2.0
// Exercise production mount and teardown without acquiring native Firefox objects.
export const nativeUiStyleId = "fixture-native-style";
export const createFirefoxTabDragCoordinator = () => ({});
export const getShellChromeHostLabel = (_id, host) => host;
export const createStaticLocaleBridge = () => ({
  snapshot: () => ({ id: "en" }),
  subscribe: () => () => {},
});

function createBridge({ window, contextId, onFatalError }) {
  const live = window.liveResources;
  if (onFatalError) window.reportToolbarFailure = onFatalError;
  const controller = {
    assertRequiredCapabilities: () => [],
    ready: async () => {},
    verifyHealth: () => true,
    snapshot: () => ({ contextId }),
    setChromeBackground() {},
    setCompactWindow() {},
    toolbarWidgets: {
      snapshot: () => ({ style: {}, panels: {} }),
      subscribe(listener) {
        live.add(listener);
        return () => live.delete(listener);
      },
    },
    dispose: () => live.delete(controller),
  };
  live.add(controller);
  return controller;
}

export {
  createBridge as createNativeUiController,
  createBridge as createFirefoxBridgeBoundary,
  createBridge as createFirefoxBookmarksBridge,
  createBridge as createFirefoxBrowserToolsBridge,
  createBridge as createFirefoxDownloadsBridge,
  createBridge as createFirefoxLocaleBridge,
  createBridge as createFirefoxNavigationBridge,
  createBridge as createFirefoxTabsBridge,
  createBridge as createFirefoxToolbarWidgetsBridge,
  createBridge as createFirefoxUrlbarCoverageBridge,
  createBridge as createFirefoxUrlbarSuggestionsBridge,
  createBridge as createFirefoxWindowControlsBridge,
};
