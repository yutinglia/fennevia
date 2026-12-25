// SPDX-License-Identifier: MPL-2.0
import type { FirefoxTrustIconState } from "./navigation-labels";

export const firefoxIconUrls = Object.freeze({
  account: "chrome://browser/skin/fxa/avatar-empty.svg",
  "arrow-down": "chrome://global/skin/icons/arrow-down.svg",
  "arrow-right": "chrome://global/skin/icons/arrow-right.svg",
  back: "chrome://browser/skin/back.svg",
  bookmark: "chrome://browser/skin/bookmark-star-on-tray.svg",
  "bookmark-hollow": "chrome://browser/skin/bookmark-hollow.svg",
  "bookmark-item": "chrome://browser/skin/bookmark.svg",
  camera: "chrome://browser/skin/notification-icons/camera.svg",
  check: "chrome://global/skin/icons/check.svg",
  "clean-link": "chrome://global/skin/icons/link.svg",
  close: "chrome://global/skin/icons/close.svg",
  crashed: "chrome://browser/skin/tabbrowser/crashed.svg",
  customize: "chrome://browser/skin/customize.svg",
  developer: "chrome://global/skin/icons/developer.svg",
  download: "chrome://browser/skin/downloads/downloads.svg",
  edit: "chrome://global/skin/icons/edit.svg",
  error: "chrome://global/skin/icons/error.svg",
  extensions: "chrome://mozapps/skin/extensions/extension.svg",
  "firefox-view": "chrome://browser/skin/firefox-view.svg",
  forward: "chrome://browser/skin/forward.svg",
  fullscreen: "chrome://browser/skin/fullscreen.svg",
  history: "chrome://browser/skin/history.svg",
  home: "chrome://browser/skin/home.svg",
  library: "chrome://browser/skin/library.svg",
  loading: "chrome://global/skin/icons/loading.svg",
  menu: "chrome://browser/skin/menu.svg",
  microphone: "chrome://browser/skin/notification-icons/microphone.svg",
  "new-window": "chrome://browser/skin/window.svg",
  "open-in-new": "chrome://global/skin/icons/open-in-new.svg",
  "picture-in-picture":
    "chrome://global/skin/media/picture-in-picture-closed.svg",
  pin: "chrome://browser/skin/pin.svg",
  plus: "chrome://global/skin/icons/plus.svg",
  print: "chrome://global/skin/icons/print.svg",
  private: "chrome://browser/skin/privateBrowsing.svg",
  reload: "chrome://global/skin/icons/reload.svg",
  search: "chrome://global/skin/icons/search-glass.svg",
  "search-tabs": "chrome://browser/skin/search-tabs.svg",
  "split-view": "chrome://browser/skin/split-view-left-16.svg",
  "screen-share": "chrome://browser/skin/notification-icons/screen.svg",
  screenshot: "chrome://browser/skin/screenshot.svg",
  settings: "chrome://global/skin/icons/settings.svg",
  sidebar: "chrome://browser/skin/sidebar-collapsed.svg",
  stop: "chrome://global/skin/icons/close.svg",
  tab: "chrome://global/skin/icons/defaultFavicon.svg",
  "tab-audio-blocked":
    "chrome://browser/skin/tabbrowser/tab-audio-blocked-circle-12.svg",
  "tab-audio-muted":
    "chrome://browser/skin/tabbrowser/tab-audio-muted-small.svg",
  "tab-audio-playing":
    "chrome://browser/skin/tabbrowser/tab-audio-playing-small.svg",
  "tab-close": "resource://content-accessible/close-12.svg",
  translate: "chrome://browser/skin/translations.svg",
});

export const trustIconUrls: Readonly<Record<FirefoxTrustIconState, string>> =
  Object.freeze({
    active: "chrome://browser/skin/trust-icon-active.svg",
    disabled: "chrome://browser/skin/trust-icon-disabled.svg",
    insecure: "chrome://browser/skin/trust-icon-insecure.svg",
    warning: "chrome://browser/skin/trust-icon-warning.svg",
  });
