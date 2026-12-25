<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import { translate } from "../../../app/i18n";
  import type { FenneviaLocale } from "../../../app/locale-state";
  import type { TabSnapshot } from "../../../app/tab-state";
  import type { TabDragShift } from "../../../app/tab-strip";
  import FirefoxIcon from "../../FirefoxIcon.svelte";

  const {
    count,
    group,
    label,
    localeId,
    onToggle,
    shift,
  }: {
    count: number;
    group: NonNullable<TabSnapshot["group"]>;
    label: string;
    localeId: FenneviaLocale;
    onToggle: (event: MouseEvent) => void;
    shift: TabDragShift;
  } = $props();
</script>

{#snippet summary()}
  <span class="fennevia-tab-strip__group-label" dir="auto">{label}</span>
  <span class="fennevia-tab-strip__group-count">{count}</span>
{/snippet}

{#if group.canToggle}
  {const action = $derived(
    translate(
      localeId,
      group.collapsed ? "tab.groupExpand" : "tab.groupCollapse",
      { count, label },
    ),
  )}
  <button
    aria-expanded={!group.collapsed}
    aria-label={action}
    class="fennevia-control fennevia-tab-strip__group"
    data-fennevia-action="toggle-tab-group"
    data-fennevia-drag-shift={shift}
    data-fennevia-group-color={group.color}
    data-fennevia-tab-group=""
    onclick={onToggle}
    title={action}
    type="button"
  >
    <FirefoxIcon name={group.collapsed ? "arrow-right" : "arrow-down"} />
    {@render summary()}
  </button>
{:else}
  <div
    class="fennevia-tab-strip__group"
    data-fennevia-drag-shift={shift}
    data-fennevia-group-color={group.color}
    data-fennevia-tab-group=""
  >
    {@render summary()}
  </div>
{/if}
