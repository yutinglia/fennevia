<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import { translate, type MessageKey } from "../../../app/i18n";
  import type { FenneviaLocale } from "../../../app/locale-state";
  import type {
    UrlbarCoverageSnapshot,
    UrlbarQuickAction,
  } from "../../../app/urlbar-coverage-state";
  import FirefoxIcon, { type FirefoxIconName } from "../../FirefoxIcon.svelte";

  const props: Readonly<{
    coverage: UrlbarCoverageSnapshot;
    disabled: boolean;
    localeId: FenneviaLocale;
    onAction: (action: UrlbarQuickAction) => void;
  }> = $props();

  const presentation = (
    action: UrlbarQuickAction,
  ): [MessageKey, FirefoxIconName] => {
    switch (action) {
      case "bookmark":
        if (props.coverage.bookmarked === undefined)
          return ["address.bookmarkPage", "bookmark-hollow"];
        return props.coverage.bookmarked
          ? ["address.editBookmark", "bookmark-item"]
          : ["address.bookmark", "bookmark-hollow"];
      case "copy-clean-link":
        return ["address.copyCleanLink", "clean-link"];
      case "search-tabs":
        return ["address.searchTabs", "search-tabs"];
      case "split-view":
        return ["address.splitView", "split-view"];
    }
  };
</script>

{#if props.coverage.quickActions?.length}
  <div
    role="group"
    aria-label={translate(props.localeId, "address.pageActions")}
    class="fennevia-address-popup__page-actions"
  >
    {#each props.coverage.quickActions as action (action)}
      {const [key, icon] = $derived(presentation(action))}
      {const title = $derived(translate(props.localeId, key))}
      <button
        type="button"
        class="fennevia-control fennevia-address-popup__page-action"
        data-fennevia-page-action={action}
        disabled={props.disabled}
        aria-label={title}
        {title}
        onclick={(event) => {
          if (event.isTrusted) props.onAction(action);
        }}
      >
        <FirefoxIcon name={icon} />
      </button>
    {/each}
  </div>
{/if}
