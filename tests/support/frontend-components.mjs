// SPDX-License-Identifier: MPL-2.0
// A single test-only SSR entry keeps the production components in the same
// Svelte module graph without mounting them in Firefox or starting a server.
export { render } from "svelte/server";
export { default as CustomizePanel } from "../../src/shell/CustomizePanel.svelte";
export { default as FirefoxIcon } from "../../src/shell/FirefoxIcon.svelte";
export { default as FirefoxTrustIcon } from "../../src/shell/FirefoxTrustIcon.svelte";
export { default as PageActions } from "../../src/shell/features/address/PageActions.svelte";
export { default as TabGroupHeader } from "../../src/shell/features/tabs/TabGroupHeader.svelte";
export { default as TabGroupPreview } from "../../src/shell/features/tabs/TabGroupPreview.svelte";
export { default as ComposableLayout } from "../../src/shell/features/composable-layout/ComposableLayout.svelte";
export { default as FirefoxToolbarWidget } from "../../src/shell/features/composable-layout/FirefoxToolbarWidget.svelte";
export { default as ProjectWidget } from "../../src/shell/features/composable-layout/ProjectWidget.svelte";
export { default as WidgetInspector } from "../../src/shell/features/composable-layout/WidgetInspector.svelte";
export { default as CustomizeGuideSection } from "../../src/shell/features/customize/CustomizeGuideSection.svelte";
export { default as CustomizeInteractionSection } from "../../src/shell/features/customize/CustomizeInteractionSection.svelte";
export { default as CustomizePanelsSection } from "../../src/shell/features/customize/CustomizePanelsSection.svelte";
export { default as CustomizeTabList } from "../../src/shell/features/customize/CustomizeTabList.svelte";
export {
  firefoxIconUrls,
  trustIconUrls,
} from "../../src/shell/firefox-icons.ts";
