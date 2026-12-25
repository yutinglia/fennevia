<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import { translate } from "../../../app/i18n";
  import type { FenneviaLocale } from "../../../app/locale-state";
  import type { TabSnapshot } from "../../../app/tab-state";
  import type { TabDragShift } from "../../../app/tab-strip";
  import FirefoxIcon from "../../FirefoxIcon.svelte";
  import TabGroupPreview from "./TabGroupPreview.svelte";

  const {
    count,
    dragActive,
    dropTarget,
    group,
    label,
    localeId,
    onDragStart,
    onEdit,
    onSelect,
    onToggle,
    shift,
    tabs,
  }: {
    count: number;
    dragActive: boolean;
    dropTarget: boolean;
    group: NonNullable<TabSnapshot["group"]>;
    label: string;
    localeId: FenneviaLocale;
    onDragStart: (event: DragEvent) => void;
    onEdit: (event: MouseEvent) => void;
    onSelect: (id: string, event: MouseEvent) => void;
    onToggle: (event: MouseEvent) => void;
    shift: TabDragShift;
    tabs: readonly TabSnapshot[];
  } = $props();

  let preview = $state<"hover" | "pointer" | "keyboard" | null>(null);
  let trigger = $state<HTMLButtonElement>();
  const canPreview = $derived(
    group.canToggle && group.collapsed && tabs.length > 0,
  );
  const open = $derived(canPreview && !dragActive && preview !== null);
  const previewLabel = $derived(
    translate(localeId, "tab.groupPreview", { label, count }),
  );
  const editHint = $derived(
    group.canEdit === true
      ? translate(localeId, "tab.groupEditHint")
      : undefined,
  );

  $effect(() => {
    if (!canPreview || dragActive) preview = null;
  });

  function togglePreview(event: MouseEvent) {
    // The pointer already opened the preview on entry. Its first click keeps it open.
    if (dragActive) return;
    if (event.detail === 0)
      preview = preview === "keyboard" ? null : "keyboard";
    else preview = preview === "pointer" ? null : "pointer";
  }

  function handleEscape(event: KeyboardEvent) {
    if (!open || event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    preview = null;
    trigger?.focus({ preventScroll: true });
  }
</script>

{#snippet summary()}
  <span class="fennevia-tab-strip__group-label" dir="auto">{label}</span>
  <span class="fennevia-tab-strip__group-count">{count}</span>
{/snippet}

<div
  aria-label={translate(localeId, "tab.groupLabel", { label })}
  class="fennevia-tab-strip__group-block"
  data-fennevia-group-color={group.color}
  onfocusout={(event) => {
    if (
      !(event.relatedTarget instanceof Node) ||
      !event.currentTarget.contains(event.relatedTarget)
    )
      preview = null;
  }}
  onpointerleave={() => {
    if (preview !== "keyboard") preview = null;
  }}
  role="group"
>
  <div class="fennevia-tab-strip__group" data-fennevia-drag-shift={shift}>
    {#if group.canToggle}
      {const action = $derived(
        translate(
          localeId,
          group.collapsed ? "tab.groupExpand" : "tab.groupCollapse",
          {
            count,
            label,
          },
        ),
      )}
      <button
        aria-expanded={!group.collapsed}
        aria-keyshortcuts={editHint ? "Shift+F10 ContextMenu" : undefined}
        aria-label={action}
        class="fennevia-control fennevia-tab-strip__group-toggle"
        data-fennevia-action="toggle-tab-group"
        data-fennevia-group-color={group.color}
        data-fennevia-group-drop-target={dropTarget || undefined}
        data-fennevia-tab-group=""
        draggable={group.canMove === true}
        ondragstart={group.canMove ? onDragStart : undefined}
        onclick={onToggle}
        oncontextmenucapture={group.canEdit === true && !dragActive
          ? onEdit
          : undefined}
        title={editHint ? `${action} · ${editHint}` : action}
        type="button"
      >
        <FirefoxIcon name={group.collapsed ? "arrow-right" : "arrow-down"} />
        {@render summary()}
      </button>
    {:else}
      <div
        class="fennevia-tab-strip__group-toggle"
        data-fennevia-group-color={group.color}
        data-fennevia-group-drop-target={dropTarget || undefined}
        data-fennevia-tab-group=""
      >
        {@render summary()}
      </div>
    {/if}
    {#if canPreview}
      <button
        bind:this={trigger}
        aria-expanded={open}
        aria-label={previewLabel}
        class="fennevia-control fennevia-tab-strip__group-preview-trigger"
        data-fennevia-action="preview-tab-group"
        disabled={dragActive}
        onclick={togglePreview}
        onkeydown={handleEscape}
        onpointerenter={(event) => {
          if (
            !dragActive &&
            !preview &&
            event.pointerType === "mouse" &&
            !event.buttons
          )
            preview = "hover";
        }}
        title={previewLabel}
        type="button"
      >
        <FirefoxIcon name="tab" />
      </button>
    {/if}
  </div>
  {#if open}
    <TabGroupPreview
      label={previewLabel}
      {localeId}
      {tabs}
      onEscape={handleEscape}
      onKeyboardFocus={() => (preview = "keyboard")}
      onSelect={(id, event) => {
        preview = null;
        onSelect(id, event);
      }}
    />
  {/if}
</div>
