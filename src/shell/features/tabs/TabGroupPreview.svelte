<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import type { FenneviaLocale } from "../../../app/locale-state";
  import type { TabSnapshot } from "../../../app/tab-state";
  import { getDisplayTabTitle } from "../../../app/tab-strip";
  import FirefoxIcon from "../../FirefoxIcon.svelte";
  import { createTabStripLabels } from "../../locale-ui";

  const {
    label,
    localeId,
    tabs,
    onEscape,
    onKeyboardFocus,
    onSelect,
  }: {
    label: string;
    localeId: FenneviaLocale;
    tabs: readonly TabSnapshot[];
    onEscape: (event: KeyboardEvent) => void;
    onKeyboardFocus: () => void;
    onSelect: (id: string, event: MouseEvent) => void;
  } = $props();
  const labels = $derived(createTabStripLabels(localeId));
</script>

<div class="fennevia-tab-strip__group-preview" role="group" aria-label={label}>
  {#each tabs as tab (tab.id)}
    {const title = $derived(getDisplayTabTitle(tab, labels))}
    <button
      aria-current={tab.selected ? "page" : undefined}
      class="fennevia-control fennevia-tab-strip__group-member"
      data-fennevia-action="preview-group-tab"
      onclick={(event) => onSelect(tab.id, event)}
      onfocus={(event) => {
        if (event.currentTarget.matches(":focus-visible")) onKeyboardFocus();
      }}
      onkeydown={onEscape}
      {title}
      type="button"
    >
      <FirefoxIcon
        name={tab.selected ? "check" : tab.split ? "split-view" : "tab"}
      />
      <span class="fennevia-tab-strip__group-label" dir="auto">{title}</span>
    </button>
  {/each}
</div>
