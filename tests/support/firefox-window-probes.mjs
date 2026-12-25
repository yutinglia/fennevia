// SPDX-License-Identifier: MPL-2.0
import { runTabDragScrollProbe } from "../firefox-tab-drag-scroll-probe.mjs";
import { runTabDragPassProbe } from "../firefox-tab-drag-pass-probe.mjs";
import { runPanelStyleProbe } from "../firefox-panel-style-probe.mjs";
import { runNativeWidgetsProbe } from "../firefox-native-widgets-probe.mjs";
import { runExtensionActionProbe } from "../firefox-extension-action-probe.mjs";
import { runUiControlsProbe } from "../firefox-ui-controls-probe.mjs";
import { runSettingsTransferProbe } from "../firefox-settings-transfer-probe.mjs";
import { runBackgroundPanelProbe } from "../firefox-background-panel-probe.mjs";
import { runNativeDialogProbe } from "../firefox-native-dialog-probe.mjs";
import { runTabOrganizationProbe } from "../firefox-tab-organization-probe.mjs";
import { runSplitTransferProbe } from "../firefox-split-transfer-probe.mjs";
import { runGroupWorkflowsProbe } from "../firefox-group-workflows-probe.mjs";
import { runNavigationKeysProbe } from "../firefox-navigation-keys-probe.mjs";
import { runHistoryMenuProbe } from "../firefox-history-menu-probe.mjs";
import { runPageActionsProbe } from "../firefox-page-actions-probe.mjs";
import { runTabPerformanceProbe } from "../firefox-tab-performance-probe.mjs";
import { runGroupDragProbe } from "../firefox-group-drag-probe.mjs";
import { runTabPreviewProbe } from "../firefox-tab-preview-probe.mjs";
import { runHistoryWidgetProbe } from "../firefox-history-widget-probe.mjs";
import { runSidebarWidgetProbe } from "../firefox-sidebar-widget-probe.mjs";

// Each mode gets its own process, startup checks, evidence and shutdown.
const probes = new Map([
  [
    "--sidebar-widget-probe",
    {
      name: "sidebarWidget",
      run: ({ client }) => runSidebarWidgetProbe(client),
      summary: "Firefox View, native sidebar visibility and restoration.",
    },
  ],
  [
    "--group-drag-probe",
    {
      name: "groupDrag",
      run: ({ client, originalHandle }) =>
        runGroupDragProbe(client, originalHandle),
      summary:
        "group creation, membership and whole-group drag across windows.",
    },
  ],
  [
    "--tab-preview-probe",
    {
      name: "tabPreview",
      run: ({ client }) => runTabPreviewProbe(client),
      summary: "native hover and keyboard tab preview, dismissal and cleanup.",
    },
  ],
  [
    "--history-widget-probe",
    {
      name: "historyWidget",
      run: ({ client }) => runHistoryWidgetProbe(client),
      summary: "Firefox History panel, recently closed tab and restoration.",
    },
  ],
  ...[100, 500, 1000].map((count) => [
    `--tab-performance-${count}-probe`,
    {
      name: "tabPerformance",
      run: ({ client }) => runTabPerformanceProbe(client, count),
      summary: "synthetic tab scale, switching, drag updates and cleanup.",
    },
  ]),
  [
    "--split-transfer-probe",
    {
      name: "splitTransfer",
      run: ({ client, originalHandle }) =>
        runSplitTransferProbe(client, originalHandle),
      summary:
        "cross-window split cancellation, transfer, selection and cleanup.",
    },
  ],
  [
    "--group-workflows-probe",
    {
      name: "groupWorkflows",
      run: ({ client }) => runGroupWorkflowsProbe(client),
      summary:
        "native group editor, collapsed group preview and drag into a group.",
    },
  ],
  [
    "--page-actions-probe",
    {
      name: "pageActions",
      run: ({ client }) => runPageActionsProbe(client),
      summary: "native bookmark editor, tab search and split view handoffs.",
    },
  ],
  [
    "--history-menu-probe",
    {
      name: "historyMenu",
      run: ({ client }) => runHistoryMenuProbe(client),
      summary: "native back and forward history menus and cleanup.",
    },
  ],
  [
    "--tab-drag-scroll-probe",
    {
      name: "tabDragScroll",
      run: ({ client }) => runTabDragScrollProbe(client),
      summary:
        "tab drag scrolling, stationary preview, native scroll ownership and terminal cleanup.",
    },
  ],
  [
    "--tab-drag-pass-probe",
    {
      name: "tabDragPass",
      run: ({ client, originalHandle }) =>
        runTabDragPassProbe(client, originalHandle),
      summary:
        "cross-window pass without drop clears the target and restores selection and reordering.",
    },
  ],
  [
    "--panel-style-probe",
    {
      name: "panelStyle",
      run: ({ client }) => runPanelStyleProbe(client),
      summary: "floating panel background opacity.",
    },
  ],
  [
    "--native-widgets-probe",
    {
      name: "nativeWidgets",
      run: ({ client, report }) => runNativeWidgetsProbe(client, report),
      summary: "Mini Window, tab groups, Fire Button cancellation and cleanup.",
    },
  ],
  [
    "--extension-action-probe",
    {
      name: "extensionAction",
      run: ({ client, profile, report }) =>
        runExtensionActionProbe(client, profile, report),
      summary:
        "extension popup, click-only tab and badge actions, uninstall and layout restoration.",
    },
  ],
  [
    "--ui-controls-probe",
    {
      name: "uiControls",
      run: ({ client, report }) => runUiControlsProbe(client, report),
      summary:
        "download indicator, disabled bookmark icons, window controls and side scrolling.",
    },
  ],
  [
    "--settings-transfer-probe",
    {
      name: "settingsTransfer",
      run: ({ client, report }) => runSettingsTransferProbe(client, report),
      summary:
        "settings UI export, preview, cancel, apply, round-trip, stale-state rejection and restoration.",
    },
  ],
  [
    "--background-panel-probe",
    {
      name: "backgroundPanel",
      run: ({ client, originalHandle }) =>
        runBackgroundPanelProbe(client, originalHandle),
      summary: "inactive-window panel pointer exit and event propagation.",
    },
  ],
  [
    "--native-dialog-probe",
    {
      name: "nativeDialog",
      run: ({ client, report }) => runNativeDialogProbe(client, report),
      summary: "native dialog fixture actions and lifecycle observations.",
    },
  ],
  [
    "--tab-organization-probe",
    {
      name: "tabOrganization",
      run: ({ client }) => runTabOrganizationProbe(client),
      summary:
        "group and split view, pinned and regular tab boundaries and cleanup.",
    },
  ],
  [
    "--navigation-keys-probe",
    {
      name: "navigationKeys",
      run: ({ client, originalHandle }) =>
        runNavigationKeysProbe(client, originalHandle),
      summary:
        "address modifiers, background tab, window and focus restoration.",
    },
  ],
]);

export const windowProbeFlags = new Set(probes.keys());

export async function runWindowProbe(
  flag,
  client,
  originalHandle,
  profile,
  log,
) {
  const { name, run, summary } = probes.get(flag);
  const report = (value) =>
    log(
      name + (flag === "--native-dialog-probe" ? "Diagnostics" : "Observed"),
      value,
    );
  const evidence = await run({ client, originalHandle, profile, report });
  return { name, summary, evidence };
}
