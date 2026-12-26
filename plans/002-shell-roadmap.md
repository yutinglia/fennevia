# Shell Implementation Roadmap

This document defines the current implementation order after the bootstrap,
runtime, frontend, and first bridge foundations have been proven. Every custom
UI slice must pass while Firefox native UI remains visible.

Issue #5 established the single process runtime and per-window lifecycle used by
all milestones. Issue #31 established the single shared four-edge frame and
reveal contract used by all remaining UI features. No later issue may create a
parallel browser-window observer, native-DOM owner, edge trigger, reveal timer,
collision system, glass token set, or window-global coordination layer.

## Current status

The [0.24.0-beta.1 Windows x64 prerelease](../docs/research/firefox-162-0.24.0-beta.1-release-validation.md)
was checked on Firefox 162.0.2 (BuildID `20261218144139`). The earlier
[0.23 restart rehearsal](../docs/research/firefox-162-0.23.0-beta.1-release-validation.md)
verified that Firefox restores a grouped split pair
and keeps both background tabs pending until activation.

[ADR-102](../docs/architecture-decisions.md#adr-102-firefox-owned-page-and-tab-actions)
and the [group workflow follow-up](../docs/research/firefox-162-tab-groups.md)
cover the 0.23 page shortcuts, keyboard navigation, folded group previews,
native group editing and cross-window split moves.

[ADR-104](../docs/architecture-decisions.md#adr-104-delegate-previews-and-group-moves-to-firefox)
adds native single-tab previews, group creation by dragging, multi-tab
heading drops, whole-group moves and batching for large tab lists.
The History, Firefox View and sidebar widgets retain their Firefox
owners. The [0.24 tab checks](../docs/research/firefox-162-tab-performance.md)
cover these workflows and focus recovery after asynchronous switches.
A separate group manager and dragging history items to the strip remain deferred.

[Fennevia 0.22.0-beta.1](https://github.com/yutinglia/fennevia/releases/tag/v0.22.0-beta.1)
fixed extension popups and cross-window drag cleanup. Its
[validation record](../docs/research/firefox-162-0.22.0-beta.1-release-validation.md)
documents the published hashes, CI and remaining manual checks.

The owner requested publication of `0.20.0-beta.1`, published on 2026-11-09.
This release adds ADR-092 through ADR-098 and Firefox 159.0.1 compatibility metadata;
release gates, publication, and its separately approved validation exception are
tracked in
`docs/research/firefox-159-0.20.0-beta.1-release-validation.md`.

Released Firefox 157 follow-up: ADR-088 gives floating panel backgrounds one
opaque panel-color base before applying their configured opacity. This fixes
the reproduced Firefox 157 Nova regression; production panel and Urlbar probes
pass. See `docs/research/firefox-157-compatibility.md` for native-theme,
security-warning, and release follow-up. Published metadata now includes 157.
ADR-089 (2026-10-01) also limits the pointer-exit geometry exception to active
windows. Eight foreground/background production cases pass; physical hover
across another application remains pending.
ADR-090 keeps healthy resting native chrome hidden during known independent
dialogs and releases transitional focus holds. Eight real native accept/cancel
cases, including beforeunload, pass on 157.0; see
`docs/research/firefox-157-native-dialogs.md`. Unknown modal and failure fallback
remain intact.

Validation baseline:

- Windows x64 prerelease `0.24.0-beta.1` and earlier prerelease
  `0.23.0-beta.1`;
- Firefox 162.0.2 BuildID 20261218144139 automated validation, with historical
  Firefox 159.0.1 BuildID 20261102144711,
  Firefox 157.0 BuildID 20260924084938,
  Firefox 153.0.4 BuildID 20260810162159, 154.0 BuildID 20260812182057,
  and 154.0.1 BuildID 20260824154132 evidence; installer accepts 153+
  after an explicit warning (ADR-048);
- first real stock-stable transition recorded in
  `docs/research/firefox-154-stable-transition.md`;
- #2, #3, #4, #5, #6, #7, #8, #9, #10, #11, #12, #13, #14, #15, #16,
  #17, #18, #22, #31, #32, #37, #39, #57, and #60 complete;
- functional Tabs with a fixed, bounded pinned section above regular overflow
  in the default Left-column placement, plus a standard-padded compact
  address/status Row above it; Row placement switches the feature to its
  horizontal semantics;
- one centered address/search popup with a combined Trust summary, permission,
  applicable-action, native Firefox provider-result list, and native-handoff
  coverage in a fifth owned root;
- ADR-082 keeps compact committed addresses trimmed at rest, restores
  Firefox's bounded untrimmed value only for a fresh focused editor, and adds
  one optional standard content-padding preset to selected Row/Column nodes;
- one-line primary navigation/status plus an empty Expanded region and Firefox
  handoffs in the default Top-row layout, all placeable through ADR-074;
- bounded lazy Firefox Places Bookmarks in Right by default, with Firefox-cached
  raster favicons and middle-click new-tab opening, but movable/orientable;
- event-driven anonymous aggregate Downloads status as a movable singleton,
  placed in Bottom by default;
- exact Firefox native DOM and complete reveal/fallback paths retained;
- production enters `active` only after the complete health gate;
- ADR-050 first-paint native hide is implemented in source; the real Firefox
  cold-start flash, CSS watchdog, and skeleton checks are `not run`.

ADR-037's single-line toolbar/caption/gutter enhancement, ADR-042's
host-anchored Firefox panel placement, and ADR-043's decorative gutter
progress lights have focused automated evidence. The 2026-08-25 adaptive-popup
correction keeps every native panel Firefox-owned while one shared handoff
chooses the content-facing direction and client-half alignment before opening.
Correctly anchored panels receive no second move; measured correction remains
only for native-owner fallback and preserves adjacency even when the panel must
overflow the Firefox client area. The real Firefox popup-placement and live
light-painting matrices remain pending and are not included in the earlier
validated baseline.

ADR-064 adds the owner-requested complete tabs/bookmarks side-role swap, bottom
panel enablement, independent loading/download/off top and bottom gutter-light
sources, cached bounded bookmark favicons, and an active-only native status
capsule. Focused automation covers the strict preference, role routing,
disabled-edge controller state, favicon sanitization/update behavior, and exact
native style count. The real Firefox visual, DPI/theme, multi-window preference,
and native-status rows remain pending.

ADR-074 supersedes only ADR-064's fixed role and sole-bottom-download clauses.
The four hosts remain unchanged, but each now renders a strict recursive widget
tree. Primary controls/features are movable and axis-aware; compatible action
duplicates are opt-in; structural primitives are always repeatable; Top stays
enabled; Left/Right/Bottom are independent; one Customize instance must remain
reachable; and Clean all panels leaves only that button in Top. Empty enabled
edges stay visible drop targets during customize mode and empty ordinary chrome
continues to drag the Firefox window. Shared drag lifecycle cleanup removes
stale target outlines, and node controls appear only on deepest hover or direct
keyboard focus. Focused automation is complete; its real Firefox matrix remains
pending.

ADR-077 adds one strict panel setting for single/multiple reveal combined with
dynamic/reserved edge lanes. It defaults and migrates to the existing
multiple/dynamic behavior, reuses the shared controller and CSS clearance
properties, preserves Firefox popup holds, and lets the 500 ms new-tab Tabs
highlight coexist in either single mode. One bounded feature root also fixes
Top/Bottom horizontal Tabs and keeps Bookmarks, Downloads, and Address overflow
bounded. Focused automation is complete; the real Firefox matrix remains
pending.

ADR-078 keeps the same palette and drawer owners but presents fixed large
features first in a Main features category. Address/Trust, Tabs/New Tab,
Bookmarks/Show Bookmarks, and Download status/Show Downloads remain adjacent
primary/companion pairs in DOM and visual order when complete; incomplete
groups reflow without blank columns or unrelated companions. A fifth optional
Guide tab documents base flows, wrappers, structural widgets, recipes, editing,
and recovery without adding onboarding persistence or privileged behavior.
Focused automation is complete; real Firefox visual and accessibility checks
remain pending.

ADR-080 keeps those owners and makes panel geometry responsive before Firefox's
ordinary minimum width becomes uncomfortable. At 560 CSS px and below, Bottom
uses a separate full-width lane and a lone side expands while retaining a
content exit corridor; two sides split according to existing visible/enabled
attributes. At 360 CSS px and below, a lone side may use the available width and
a denser tier tightens gaps and fixed Top/Bottom heights. The behavior does not
depend on `allowCompactWindow`, so both retained-floor and opt-in smaller
windows receive the same bounded reflow. Focused automation is complete; the
real Firefox narrow-window matrix remains pending.

ADR-066 follows the first tabbar interaction correction with explicit
click-versus-window-drag reconciliation, synchronous pointer holds around tab
selection/close, a project-owned container stripe with a closed native-class
fallback, and mutually exclusive loaded favicon/fallback painting for tabs and
bookmarks. It reuses the shared edge timer and existing bridge fields. Focused
automation passes; the real Firefox visual, input-modality, drag, theme, and
second/private-window rows remain pending in
`docs/testing-and-recovery.md` §§6.1 and 6.5.

ADR-067 refines that pointer-select hold so a click on a tab item does not hide
the configured side surface while the pointer remains inside the panel. It
replaces `elementFromPoint` restore-and-release with a geometric panel hit test,
ignores only in-viewport in-panel null-`relatedTarget` pointerouts, ignores
window `blur` while this chrome window remains OS-active, reasserts the pointer
hold during in-list tab drag and after source `dragend` without using those
event coordinates, blurs leftover surface focus after a
pointer-origin restore or tab drag, and shortens the coupled
new-tab highlight/reveal to 500 ms. Focused automation is required; the real
Firefox rows remain pending.

ADR-071 drives Firefox-owned tab multi-select from the same strip. ADR-072
corrects the resulting single-tab downward-drop asymmetry by applying one
insertion-boundary conversion to every move-set size and verifies the complete
native order before consuming a same-window drag. It also rejects invalid
geometry and enlarges the owned list's top/bottom landing zones, including the
strip gap and New Tab region, without adding layout, a drag owner, or a timer.
Focused automation passes; the real Firefox single/multi downward-drop and
edge-target rows remain pending in `docs/testing-and-recovery.md` §6.1.

ADR-044 (#64) adds the read-only nav-bar widget mirror in the top surface with
owner-approved rendering of extension identity data. ADR-045 deprecates that
mirror as the only widget source and adds a Fennevia-owned customize mode with
four-edge zones, the full CustomizableUI inventory, bounded style tokens, and
owner-approved adopt/restore writes. ADR-047 makes that editor a live four-edge
HTML5 drag-and-drop session. ADR-054 adds bounded global interaction controls
for separate in-window/window-leave hide timing, temporary reveal timing,
shortcut-tip timing, and edge trigger thickness. These have focused automated
evidence. The 2026-08-22 activation correction preserves Firefox's delegated
Account/Library/All Tabs owners, opens native menu widgets on the project host,
and projects compound Zoom/Edit/Profiler placements into their independently
actionable native parts. The Zoom reset part also displays Firefox's live
localized percentage. Focused automation passes; the corresponding live
Firefox rows remain pending. The complete real Firefox matrices in
`docs/testing-and-recovery.md` §6.8 and §6.9 remain pending.

ADR-061 adds a focused per-window Urlbar-suggestions bridge and accessible
combobox/listbox to the existing address overlay. It reuses Firefox's current
query-context builder, shared provider manager, search engines/suggestions,
ranking, and `pickResult` execution; no project provider or network endpoint is
added. Focused tests and Firefox 154 provider-contract/production-panel probes
pass. The representative-provider, Firefox 153, second/private, full
accessibility/layout, failure-injection, and release matrices remain pending in
`plans/008-native-urlbar-suggestions.md` and
`docs/testing-and-recovery.md` §6.4.1.

ADR-062 upgrades the existing tab reorder presentation without changing its
bridge: a pointer-aligned full-row ghost and transform-only neighboring-row gap
show the final order, while the keyboard path exposes its shortcut and
announces a successful move. Focused automation is complete; the real Firefox
visual and assistive-technology rows remain pending in
`docs/testing-and-recovery.md` §6.1.

ADR-063 adds the owner-requested terminal drag behavior: marker-only OS data,
same-kind target-strip adoption, another Firefox window's content-area append,
Firefox-owned detach outside Firefox, normal/private rejection, and
capture-phase plus source-snapshot cleanup of the configured edge hold. Its
external target preview reserves one real row-height layout slot so short lists
grow without a false
overflow scrollbar, overlays a visible generic tab row at the accepted point,
and clears both on a no-drop target-window exit. It uses one ephemeral
privileged coordinator. The [current transfer paths](../docs/firefox-internals-map.md#whole-groups)
also handle native split pairs and whole groups. Focused automation is complete and the ordinary gate passes; the
real multi-window/content/external-drop matrix remains pending in
`docs/testing-and-recovery.md` §6.1.

ADR-081 closes the owner-reported accidental and repeated detach path without
removing ADR-063 behavior. Same-window reorder and target adoption still start
immediately through the original window-event route, but an unconsumed source
detach remains cancelled until its bounded terminal point is at least 16 CSS
pixels from `dragstart`. No post-detach tab set or cooldown blocks a later
reorder, adoption, or intentional outside-tabbar drag.
Composable-layout nodes now ignore bubbled child-widget drag starts, preventing
the closed-Customize layout handler from cancelling the tab's HTML drag. Local
list/drop-zone handlers remain the only in-frame terminal owner; a temporary
capture fallback was removed after runtime probing proved it raced ahead of
same-window drop. A new physical drag replaces only a stale coordinator
transfer owned by that same window, so the reported second-tab retry does not
escalate to shell fallback.
The owner confirmed normal-window multi-index reorder, intentional outside
detach, and cross-window transfer on Firefox 154.0.1. The complete ordinary
`npm run verify` gate and Windows PowerShell 5.1 fixed-list suite pass after the
final probe cleanup. Private-window and complete Browser Console rows remain
pending in `docs/testing-and-recovery.md` §6.1.

Use [focused Bun tests](../docs/development-workflow.md#local-checks) for ordinary
shell work and Windows CI for merging. The current root check is `bun run verify`.
Earlier command names and coverage figures below record the tools used at each milestone.
For owner builds, follow the [personal prerelease checklist](../docs/testing-and-recovery.md#personal-prereleases)
under ADR-100.

Governance foundation:

1. #18 selected MPL-2.0 and the third-party attribution/provenance policy.
2. #39 established deterministic, checksum-published Windows prereleases with
   exact tagged source, tested Firefox compatibility records, explicit
   registered-profile installation, and independently reverified public assets.
   ADR-048 later relaxed the exact BuildID install gate to Firefox 153+ with a
   warning.
3. #57 added the PowerShell console as the development-environment entry and
   an advanced release host without changing the installer transaction
   contract. ADR-049 adds `FenneviaSetup.exe` as the recommended release GUI.

Historical research records remain accurate for the milestone they tested.
Current production architecture is defined by this roadmap, the master plan,
`docs/architecture.md`, and accepted ADRs.

## Milestone A: Per-window XHTML ownership — complete

### Historical proof from #6

Issue #6 first proved three isolated XHTML mount islands:

- a visible primary diagnostic host;
- a hidden sidebar host;
- a hidden inert overlay host.

That spike established:

- explicit XHTML namespace creation;
- project-prefixed ownership;
- exact insertion-point validation;
- all-or-nothing rollback;
- second/private-window isolation;
- Browser Toolbox ownership evidence;
- native prompt, browser-content, and OS-control preservation;
- deterministic removal.

The exact tested shape remains documented in
`docs/research/firefox-153-shell-hosts.md` and ADR-020.

### Current production shape from #31

ADR-026 supersedes only the initial production geometry. The current runtime
uses one zero-layout XHTML frame under the validated `#browser` hierarchy with
ordered independent:

- top host;
- left host;
- right host;
- bottom host;
- centered address-overlay host, ordered last;
- one project-owned generated style node.

Each of the four edge hosts and the address-overlay host contains exactly one
project-owned XHTML mount target and one Svelte root. Structural descendants
remain XHTML. Packaged Firefox icons render on decorative XHTML mask spans;
only reviewed caption/generic `svg[data-fennevia-icon]` exception subtrees use
SVG.
Project ownership stops at the frame descendants. Firefox-native nodes are
neither moved nor reconciled.

Gate: complete mount or complete fail-open rollback in normal, second-normal,
and private windows.

## Milestone B: Health, safe start, and emergency fallback — complete

The per-window state model is:

- `created`;
- `mounted`;
- `healthy`;
- `active`;
- terminal `failed`;
- controller-only `disposed`.

Issue #7 provides:

- validated state transitions;
- cumulative project root attributes;
- finite health deadline;
- privacy-safe first causal errors;
- `fennevia.safeStart` before manifest lookup/import;
- privileged `Ctrl+Alt+Shift+F12` emergency fallback;
- development-only constructor collaborators for failure injection;
- deterministic reverse cleanup.

Issue #31 updates the current health checks to require the complete frame, all
four ordered hosts, mount targets, roots, parsed frame-scoped styles, edge
controller, emergency handler, and declared bridge capabilities. ADR-032 later
adds the sole production `healthy -> active` caller after those checks and owns
the exact reversible native selectors; it does not change this health model.

Gate: every broken host, frontend, CSS, controller, capability, or pending
operation leaves native Firefox UI usable.

Evidence:

- ADR-021;
- ADR-026;
- `docs/research/firefox-153-shell-health-recovery.md`;
- `docs/research/firefox-153-four-edge-shell.md`.

## Milestone C: Deterministic Svelte production build — complete

Issue #8 proved:

- Svelte 5 and TypeScript inside Firefox privileged XHTML;
- one fixed tree-fragment IIFE;
- extracted root-scoped CSS;
- event, input, conditional, and template behavior;
- official unmount/remount;
- normal/second/private state isolation;
- deterministic double build;
- no HMR, CDN, source map, remote font, runtime endpoint, or unexpected chunk;
- exact package inventory and CI gates;
- broken-bundle fail-open behavior.

Issue #31 keeps the same generated API and artifact contract but mounts four
independent roots inside one shared frame. Build determinism, one-shot
registration, namespace ownership, and official unmount requirements are
unchanged.

Tailwind, Shadow DOM, runtime stylesheet registration, and a component library
remain rejected because the smaller local implementation satisfies current
requirements.

Gate: deterministic artifacts and complete frontend cleanup in every supported
window.

Evidence:

- ADR-022;
- ADR-026;
- `docs/research/firefox-153-svelte-build.md`;
- `docs/dependency-reviews/frontend-toolchain-2026-08-15.md`.

## Milestone D: Typed Firefox bridge boundary — shared foundation complete

Issue #9 implements the shared boundary:

```ts
interface FirefoxBoundary {
  readonly capabilities: CapabilitySnapshot;
  dispose(): void;
}
```

The exact internal shape remains private, but the rules are fixed:

- one exclusive context per managed window;
- runtime validation of required and optional symbols;
- privacy-safe typed errors;
- context-scoped opaque native-handle registries;
- idempotent subscriptions and disposal;
- no native handle in ordinary or Svelte state;
- ESLint rejection of Firefox implementation imports/globals from
  `src/app/` and `src/shell/`;
- no generic service container or Firefox SDK.

Gate for every feature bridge:

- current Firefox source and runtime evidence;
- ordinary immutable public data;
- explicit actions;
- event-driven updates rather than idle polling;
- stale and foreign ID rejection;
- normal/private isolation;
- deterministic cleanup;
- required-capability fail-open behavior.

Evidence: ADR-023 and
`docs/research/firefox-153-bridge-boundary.md`.

## Milestone E: Tabs bridge and default-left vertical tabs — complete

### E.1 Typed tabs bridge (#10)

The current public tabs contract provides:

- ordered immutable tab snapshots;
- stable context-bound opaque IDs;
- selected, title, safe favicon, pinned, loading, order, group and split state;
- selection, opening, closing, pinning, movement and native panel handoffs;
- event-driven updates with immutable row reuse, batched moves and
  [per-window restore handling](../docs/firefox-internals-map.md#event-batching);
- stale, malformed, and foreign-window failures;
- deterministic subscription/controller disposal.

A Svelte-independent adapter copies only allowlisted primitive fields.

See ADR-024, the [original bridge](../docs/research/firefox-153-tabs-bridge.md)
and [current Firefox dependencies](../docs/firefox-internals-map.md#address-navigation-and-tab-handoffs).

### E.2 Accessible tab UI (#11)

Issue #11 supplies:

- native-order tab rendering;
- selected/title/favicon/pinned/loading state;
- select, new, close, pin, and unpin controls;
- sibling interactive controls rather than invalid nesting;
- roving keyboard focus, Home/End, activation, deletion, and focus recovery;
- a conditional fixed pinned section and independently bounded pinned/regular
  overflow;
- text-only titles and property-only allowlisted favicons;
- normal/second/private isolation;
- native tab strip retained.

ADR-026 reorients the same data, action, and accessibility contract vertically
inside the left edge. Up/Down replaces horizontal arrow movement, and many tabs
scroll inside the bounded left panel.

Issue #60 completes the remaining row-level native parity on that same strip:

- middle-click close;
- primary/keyboard-only pin and audio buttons; middle-clicking those controls
  or their icons cannot activate them or close the containing tab, while the
  close button retains one middle-button close through the row's `auxclick`;
- middle-click/accel New Tab insertion after the current tab (ADR-070);
- audio playing/muted/blocked plus a sibling mute toggle;
- camera, microphone, and screen-sharing status plus crashed-tab state through
  closed optional snapshot fields;
- container color stripe and bounded label;
- attention and picture-in-picture indicators;
- packaged Firefox semantic icons, fixed trailing action grid areas, and the
  native loading asset's built-in reduced-motion behavior;
- drag reorder with a live pointer-following source row, pointer-aligned full-row
  browser ghost, transform-only neighbor gap, insertion marker, target-window
  reveal of the configured tabs edge, row-height target layout reservation with a visible
  generic landing row and no-drop exit cleanup, ordinary default cursor, and
  orientation-aware keyboard reordering with a polite move announcement;
- Firefox-owned `#tabContextMenu` handoff with #31 popup hold, synchronous lazy
  Fluent activation, and the NativeUi token that prevents original chrome from
  revealing around its native-tab anchor.

The [Firefox 162 tab workflows](../docs/firefox-internals-map.md#tab-previews-group-drops-and-history)
add these paths to the same strip.

- Hovering or focusing an individual tab can open Firefox's preview in
  normal windows. Private windows and disabled previews keep text tooltips.
  Folded groups use a text list of their members.
- Drop a tab or eligible selection onto a heading to join the group.
  Dwell over another ungrouped tab and drop to create a group when Firefox
  permits it. The native editor handles naming, color, saving and removal.
- Drag a heading to move a whole group within a window or to another
  window of the same privacy kind. Cancelling never detaches a member.

Custom group editing, workspaces, custom split layouts and container icon
loads from `resource://usercontext-content/` remain deferred.

Issue #109 adds Firefox-owned tab multi-select on the existing strip (Accel
toggle, Shift range, selection drag/keyboard move, row close/mute/pin, native
menu). Evidence: ADR-071 and
`docs/research/firefox-153-154-tab-multiselect.md`.

ADR-072 applies the same pre-removal insertion-boundary conversion to single
and multi-tab downward drops, rejects non-finite hit-test geometry, verifies
the complete native order before consuming a transfer, and expands the
project-owned top/bottom landing targets. The existing keyboard move path is
unchanged. Evidence:
`docs/research/codebase-robustness-audit-2026-08-24.md`.

ADR-073 supersedes ADR-041 only where it required one flat scrolling list.
Pinned rows now occupy a conditional, labelled, height-capped section above a
divider; regular rows fill their own scroller below. Both retain the same full
row controls, roving tab order, native snapshot order, pinned-boundary drag
rules, and shared edge owner. Evidence:
`docs/research/firefox-154-pinned-tabs-area.md`.

ADR-086/087 add progressive tab-drag autoscroll within the eligible partition.
The inner edge region retains row-relative precision; outer-edge distance and
dwell raise a speed cap derived from visible extent and actual overflow.
Moving inward stops immediately, and scrolling updates insertion geometry
without requiring another pointer event. Native partition scrollbars retain
visible position feedback throughout the drag. A transparent receiver outside
the list's ancestry and temporary project-only ancestor scroll suppression
prevent the native fixed-step path from competing; the existing drag lifecycle
owns cleanup. No bridge, setting, payload, or release support
boundary changes. Evidence and remaining physical/OS-drag checks:
`docs/research/firefox-155-tab-drag-scroll.md`.

Evidence: ADR-025, ADR-026, ADR-041, ADR-058, ADR-060, ADR-062, ADR-063,
ADR-065, ADR-066, ADR-070, ADR-071, ADR-072, and ADR-073, plus
`docs/research/firefox-153-tab-strip.md`,
`docs/research/firefox-153-tab-strip-parity.md`,
`docs/research/firefox-153-154-tab-status-indicators.md`,
`docs/research/firefox-153-154-native-shell-icons.md`,
`docs/research/firefox-154-tab-drag-spatial-preview.md`,
`docs/research/firefox-154-tabbar-interaction-follow-up.md`,
`docs/research/firefox-154-shell-interaction-second-follow-up.md`, and
`docs/research/firefox-153-154-related-new-tab.md`, plus ADR-055
and `docs/research/firefox-153-154-panel-context-actions.md`.

## Milestone F: Shared four-edge interaction and design frame — complete

Issue #31 provides one common contract for every feature surface:

- independently owned top, left, right, and bottom hosts;
- hidden-at-rest state with no permanent content space;
- pointer, keyboard, focus, popup, and bounded programmatic reveal reasons;
- one tracked anti-flicker hide timer per edge, with a bounded configurable
  delay;
- deterministic corner ownership;
- overlap clearances and collision policy;
- `Escape` and focus restoration;
- suspension for customize mode, DOM fullscreen, and native modal state;
- browser-fullscreen and resize behavior tied to the validated browser geometry;
- frame-scoped Fennevia glass tokens;
- near-solid, reduced-transparency, reduced-motion, forced-colors, and
  responsive fallbacks;
- all-or-nothing mount and reverse disposal.

Feature modules receive a narrow surface API. They do not manipulate CSS
classes, timers, z-index values, or trigger DOM directly.

ADR-053 and `plans/007-codebase-modularization.md` organize those modules into
feature folders. Top-level files remain compatibility facades; no feature may
use the refactor to create a second controller, timer, trigger, or privileged
boundary.

Current default contents:

- left: functional vertical tabs;
- top: one-line primary navigation, address/page status, fixed native-detail
  and Firefox-tool handoffs;
- right: functional bounded/lazy bookmarks;
- bottom: functional bounded download progress/status.

ADR-064 keeps the top role fixed, permits only a complete left/right role swap,
and permits disabling the bottom surface. It does not create a fifth edge role,
duplicate tabs/bookmarks controller, or independent trigger/timer.

ADR-055 layers one bounded project-owned common context menu onto every edge:
Settings on top, New Tab on the configured tabs side, Manage Bookmarks on the
configured bookmarks side, and Firefox Downloads on bottom, plus available Fennevia/native
customization and original-toolbar actions. Tab and bookmark descendants retain
their specific owners. All paths reuse the shared popup hold and deterministic
focus/listener cleanup. A 2026-08-22 owner-reported follow-up corrected the
native-parent/delegated-item event order and explicit focus release needed for
panel auto-hide. Focused automation is complete; the repeated real Firefox
153/154 context-menu matrix remains not run.

Gate: pointer, keyboard, focus, popup, corner, suspension, layout, and cleanup
behavior pass in normal, second-normal, and private windows without changing
native UI.

Evidence: ADR-026 and
`docs/research/firefox-153-four-edge-shell.md`.

## Milestone G: Top-edge primary navigation — complete (#12)

### Bridge work

Research and implement the minimum selected-browser navigation contract:

- `canGoBack`;
- `canGoForward`;
- loading state;
- Reload/Stop state;
- bounded display title/location only where required;
- Back, Forward, Reload, Stop, and New Tab actions;
- selected-browser handoff;
- current Firefox command/controller semantics;
- event-driven progress/location/command-state updates;
- deterministic disposal.

No native browser, controller, progress listener, principal, or Firefox-owned
DOM enters ordinary state.

### Top-surface UI

Use #31's top host and shared reveal contract:

- compact Back and Forward;
- deterministic Reload/Stop;
- New Tab;
- accessible labels and visible focus;
- narrow-window behavior;
- no editable address field;
- no fake overflow/menu control;
- no replacement titlebar or caption commands.

Gate:

- state matches native semantics;
- actions never target the previous selected browser;
- rapid navigation/tab switching/disposal is deterministic;
- top surface is hidden at rest and adds no permanent height;
- native navbar remains visible and unchanged;
- capability or surface failure fails open.

Validated on Firefox 153.0.4 for Windows in normal, second-normal, private, and
Browser Toolbox runs. Missing navigation capability, frontend failure, safe
start, cleanup, rapid tab/navigation changes, and Reload/Stop timing all passed.

Evidence: ADR-027 and
`docs/research/firefox-153-navigation-controls.md`.

### Current ADR-037/ADR-042 extension

The same top host now renders one non-wrapping row with the existing navigation
state, a launcher for the existing centered popup, loading feedback, fixed page
actions, Firefox-owned detail/tool handoffs, and progressive disclosure. The
browser-tools boundary delegates Trust/identity, protections, permissions,
Downloads, Unified Extensions, built-in full-page translation, the application
menu, Settings, customization, and complete original-toolbar access without
exposing their data or arbitrary widget identity. ADR-042/ADR-057 keep native
chrome hidden for the seven popup actions
and re-anchors each Firefox-owned panel to the clicked project host. Settings,
customization, and the complete original-toolbar path keep their previous
owners.

Focused automation is complete. Cold-start, real native-panel placement against
collapsed chrome, caption commands, drag release, responsive/fullscreen
geometry, second/private windows, and fail-open remain post-push manual checks.
Evidence: ADR-037, ADR-042,
`plans/004-single-line-toolbar-ui-ux.md`,
`docs/research/firefox-153-single-line-toolbar-handoffs.md`, and
`docs/research/firefox-153-native-popup-anchoring.md`.

## Milestone H: Compact address launcher and centered popup — complete (#13)

Compose one short, non-editable launcher with the completed #11 tab UI and put
the sole custom editable address field in a centered project-owned overlay.

### Bridge and command work

The bridge adopts current Firefox semantics for:

- user-facing display location;
- URL fixup;
- ordinary search submission;
- principals and load options;
- executable/special schemes;
- current-tab disposition;
- `Ctrl+L` command ownership and fallback;
- connection/HTTPS classification;
- Enhanced Tracking Protection detection, blocking, and exceptions.

Only bounded ordinary text, fixed typed state, and explicit actions cross the
privileged boundary. Native Urlbar, browser, identity/protections handler,
allow-list, progress, command, and event objects stay private.

### UI work

- compact launcher above the tab list with bounded committed location and one
  Firefox-style leading Trust shield derived from real connection/protection
  state;
- centered nonmodal popup with one independent draft and fuller status text;
- `Ctrl+L` opens, focuses, and selects the popup only while the healthy custom
  shell accepts the command;
- native `Ctrl+L` remains available while inactive, failed, safe-started,
  unsupported, or disposed;
- Enter submits;
- Escape/cancel discards the draft and restores a valid prior target or content;
- selected-tab changes close/discard; background same-tab navigation cannot
  overwrite an active draft;
- popup priority suppresses the four edge surfaces without creating another
  edge controller;
- initial #13 shipped no custom suggestion/result stack, moved native DOM, fake
  security icon, or arbitrary `loadURI` helper; ADR-061 later adds only the
  bounded native-provider projection described below.

Gate:

- URL-like and search-like input delegates to current native Urlbar behavior;
- navigation cannot overwrite an active draft;
- no input or complete URL enters diagnostics or persistence;
- the combined configured tabs surface remains compact, bounded, and hidden at rest;
- compact and detailed status match the same current Firefox state and become
  conservatively unavailable when Firefox has no coherent status;
- native Urlbar remains visible and unchanged;
- failure restores native fallback.

Validated on Firefox 153.0.4 in normal, second-normal, private, fail-open,
frontend-recovery, and Browser Toolbox runs. Issue #37 separately completes
native permission/page-action coverage and retained access.

Evidence: ADR-028 and
`docs/research/firefox-153-address-popup.md`.

### ADR-061 native provider-result extension — focused implementation complete

- query through the current window's existing `gURLBar.startQuery()` context
  builder and shared parent `ProvidersManager`;
- restore the exact native controller identity before asynchronous provider
  work; keep the native view closed and build no native row;
- project at most 20 immutable bounded rows with closed type/source enums,
  validated local icon references, direct/native class, and per-window opaque
  action token;
- execute ordinary URL/search/keyword/switch-tab/omnibox/remote-tab rows through
  native `pickResult`, using ADR-085's options and validated browser ID on 155;
  search-mode follow-up remains synchronous on 153/154, while 155's
  `providesSearchMode` rows use the complete native handoff;
- route tip/dynamic/restrict/AI/unknown or other row-dependent results to the
  complete native Urlbar with the draft preserved;
- retain raw Enter submission when no row is selected and keep complete native
  handoff available on every failure;
- use one ARIA combobox/listbox with keyboard, pointer, polite status,
  responsive, forced-color, and deterministic cleanup behavior;
- add no Fennevia engine, provider, provider policy, ranking, persistence,
  telemetry, or network request.

Focused bridge/state/UI tests and Firefox 154 provider-contract plus
production-panel probes pass. The complete provider/settings, Firefox 153,
second/private, one-off/rich, accessibility/layout, Browser Toolbox,
failure-injection, and release rows remain not run. Evidence: ADR-061,
`plans/008-native-urlbar-suggestions.md`, and
`docs/research/firefox-153-154-native-urlbar-suggestions.md`.

ADR-085's 2026-09-06 corrected production probes pass on Firefox 155.0.1 and
154.0.1. The final 155 full lifecycle/Browser Toolbox/core-feature audit also
passes. Remaining provider, interactive, and release rows stay explicitly
unvalidated; the published package's support promise is unchanged. Evidence:
`docs/research/firefox-155-compatibility.md`.

## Milestone I: Default-right bookmarks — complete (#14)

Replace the obsolete generic “sidebar MVP” direction with a focused,
project-owned bookmark-side feature (right by default; ADR-064 permits the
complete paired-role swap).

### Places bridge

Implemented and validated:

- major Firefox bookmark roots;
- bounded/lazy folder-child queries;
- folder/bookmark/separator snapshots;
- context-bound opaque IDs;
- event-driven create/remove/move/reorder/title/URL updates;
- current-tab and source-validated new-tab opening;
- fixed current-window Manage Bookmarks handoff to Firefox's Library;
- private-window behavior;
- deterministic observer/query cleanup.

Bookmark URLs need not enter Svelte state merely to open a bookmark. Large trees
must not be mirrored eagerly.

### Bookmark side-surface UI

- root selector or documented section layout;
- nested folder hierarchy;
- expand/collapse;
- current-tab and supported new-tab opening;
- safe empty/loading/truncated/stale/error states;
- keyboard traversal and focus stability;
- pointer/keyboard bookmark/folder context actions with bounded placement,
  focus restoration, and configured-edge popup-hold cleanup;
- middle click opens through the existing bounded new-tab disposition without
  browser autoscroll;
- Firefox-cached favicons use only bounded raster `data:` values assigned to an
  image property, with the fixed packaged bookmark icon as fallback and no
  remote project request;
- native Library, `Ctrl+D`, bookmark dialogs, and management paths retained.

Gate:

- live native bookmark changes reconcile without continuous polling;
- bookmark titles/URLs/folder contents do not enter normal logs or persistence;
- the configured bookmark surface is hidden at rest and adds no permanent width;
- native bookmark access remains usable;
- failures fail open.

The selected bridge uses one per-window opaque registry and one exact Places
observer. Child pages are limited to 32 items, visible depth to 8, and expanded
folders to 20. It delegates non-executable bookmark opening to current
`PlacesUIUtils`, never exposes URLs/GUIDs to Svelte, and health-gates the four
roots plus first page. The ordinary, second-window, private-window, Browser
Toolbox, missing-capability, and frontend-recovery matrices passed on Firefox
153.0.4 while native bookmark UI remained visible.

Evidence: ADR-029 and ADR-064,
`docs/research/firefox-153-bookmarks-surface.md`, plus ADR-055 and
`docs/research/firefox-153-154-panel-context-actions.md`, and
`docs/research/firefox-154-configurable-panels-bookmark-favicons-status.md`.

## Milestone J: Bottom-edge download progress/status — complete (#32)

### Downloads bridge

Implemented and validated:

- current Downloads modules/list/view semantics;
- active, paused, succeeded, failed, and canceled state;
- known-size and unknown-size progress;
- aggregate progress definition;
- normal/private isolation;
- event/view-driven updates;
- context-bound opaque IDs;
- bounded anonymous display values with no filenames;
- deterministic native-view and subscription cleanup.

Do not expose source URLs, referrers, headers, cookies, full target paths,
principals, or native download objects.

### Bottom-surface UI

- compact aggregate progress track;
- determinate and indeterminate states;
- active count;
- bounded item summary only where privacy and space allow;
- completion/error/no-active states without continuous animation;
- hidden state continues receiving updates;
- activity does not force unsolicited reveal;
- accessible progress semantics;
- native Downloads panel, notifications, reputation, safety, and management
  behavior retained.
- ADR-064 may disable the owned bottom surface and its pointer/keyboard trigger
  without stopping the per-window anonymous download bridge or native Firefox
  Downloads paths.

Gate:

- single/multiple/mixed-size progress is correct without idle polling;
- enabled bottom surface is hidden at rest and adds no permanent padding;
- filenames, paths, source URLs, and private activity do not enter normal logs;
- failures fail open.

The final bridge selects PUBLIC for normal windows and PRIVATE for private
windows, registers one exact list view per window, ignores replayed terminal
history, retains three newly observed terminal records, and exposes at most six
anonymous items with counts capped at 999. Known-size progress is byte-weighted;
any active unknown-size record makes the aggregate explicitly indeterminate.
No timer, action, filename, path, source URL, private marker, or per-item byte
value crosses into application/Svelte state.

Normal, second-normal, private, hidden-update, native-panel alternation,
keyboard reveal, Browser Toolbox, hard-disable, exact view removal, malformed
data, missing capability, frontend, bootstrap, and safe-start matrices passed.
Evidence: ADR-030 and
`docs/research/firefox-153-downloads-surface.md`.

## Milestone K: Urlbar trust, permission, and action coverage — complete (#37)

### Inventory and bridge

- exact Firefox 153 leading/trailing status, permission, prompt-anchor,
  conditional/static/dynamic page-action, and provider-control inventory;
- one read-only per-window owner-state observer with four fixed targets;
- fixed sharing, blocked-permission, and applicable-item enums plus booleans;
- generic extension/unknown-action presence without extension identity or
  action IDs;
- no URL, origin, principal, certificate, permission record/scope, native
  label, provider result, browser/window object, or native node crossing the
  #37 coverage bridge;
- deterministic observer/subscriber/application cleanup and fail-open.

### Detailed popup and retained access

- short launcher remains bounded location plus one combined Firefox Trust
  shield for real connection/HTTPS and ETP status;
- the centered popup shows permission indicators and the available
  [native page actions](../docs/firefox-internals-map.md#address-navigation-and-tab-handoffs);
- native identity/trust/protections/permission/extension/page-action panels,
  prompts, providers, suggestions, and one-offs remain Firefox-owned;
- one explicit action closes the project popup and invokes current
  `window.openLocation()`.

Gate passed on Firefox 153.0.4 with HTTP, valid HTTPS, internal, network-error,
blocked-camera, ETP exception/restore, dynamic zoom, normal, second-normal,
private, Browser Toolbox, missing-capability, exact restoration, and cleanup
evidence.

Evidence: ADR-031 and
`docs/research/firefox-153-urlbar-coverage.md`.

Firefox 154.0.1 follow-up: the bridge now treats the parent
`hasPermissions` attribute as the blocked-permission visibility envelope, so
Firefox's parent-first clear order cannot publish contradictory state. Focused
and full local automation pass; a corrected-package real-Firefox new-tab run
remains pending. Evidence:
`docs/research/firefox-154-urlbar-coverage-permission-transition.md`.

ADR-061 narrowly supersedes the provider-result rendering ban through its own
focused bounded projection and opaque-action bridge. This does not change the
#37 owner-state observer, fixed permission/action summary, or complete native
security/action handoff.

## Milestone L: Content-only active mode — complete (#15)

Begin only after #7, #31, #11, #12, #13, #14, #32, and #37 are complete with
real native-visible validation.

Create a reviewed native-UI coverage inventory mapping every candidate hidden
surface to:

- exact current Firefox owner/source;
- Fennevia replacement;
- retained native access path;
- failure behavior;
- test evidence.

Do not hide a broad parent merely because some descendants have replacements.

Active-mode contract:

- all Fennevia surfaces remain hidden at rest;
- no custom surface reserves permanent layout;
- only narrow documented edge triggers remain interactive;
- each surface reveals independently through #31;
- clearing `active` restores native UI immediately without Svelte or restart;
- missing bundle, CSS, host, controller, command, or bridge capability clears
  active state;
- #37 native handoff reveals/focuses the retained Urlbar while active and
  returns to the intended content-only presentation afterward;
- trust/identity/certificate, protections, permission, extension, bookmark,
  translation, zoom, overflow, and prompt-anchor paths stay reachable;
- native prompts, notifications, dialogs, find bar, menus, extension actions,
  Library, Downloads access, DevTools, and OS controls remain reachable;
- customize mode normally suspends active mode;
- DOM fullscreen follows an explicit security-preserving policy.

Gate: every controlled failure leaves or restores a usable native browser shell.

ADR-032 implements the final `healthy -> active` production transition and one
exact per-window native visibility controller. ADR-037 extends its stylesheet
to seven exact rules for reviewed toolbox/toolbar geometry, non-caption
content, bookmarks/sidebar collapse, a 7px content gutter, and tabbox border.
ADR-064 adds the active native status capsule and forced-colors override.
ADR-068 adds the compact-window rule. Health checks ten top-level rules.
ADR-038 collapses every native caption copy at rest and places project-owned
window controls on the top row. Native vertical-tab titlebar ownership,
notifications, popups, dialogs, content, and DevTools remain intact. Native
focus, open sidebar panels, #37's Urlbar handoff, and ADR-037's original-toolbar
handoff temporarily reveal the complete native owner. With horizontal
Firefox tabs in `hide-on-close` mode, the same reveal keeps a
[visible sidebar launcher](../docs/firefox-internals-map.md#sidebar)
usable even with no panel open. Vertical tabs alone do not hold it open.
Fennevia-initiated
host-anchored or token-listed panels do not reveal the navbar. ADR-056 also
proxies other non-excluded non-security hidden-toolbox XUL popups to a fixed
project anchor after yielding to an exact feature host; missing or ineffective
movement retains Firefox chrome and a thrown move suspends before fail-open.
ADR-103 moves only the new-group editor to that proxy while it is opening.
ADR-057 excludes `#notification-popup` from post-open movement and preserves
Firefox's lazy owner while pre-anchoring healthy hidden-toolbox notifications
to the fixed project proxy. Original chrome stays hidden on that path;
unavailable or ineffective routing holds complete native reveal, so Firefox
security timing and actions remain authoritative. The owner-observed Firefox
154 AMO path currently takes that accepted complete-native-chrome fallback.
Customize, native dialogs,
and DOM fullscreen suspend project hiding.
Partial activation CSS fails open only the affected window.

Gate passed on Firefox 153.0.4 with normal/second/private, active rest and
geometry, all edge paths, complete native Urlbar/Downloads/sidebar paths,
customize/browser fullscreen, Browser Toolbox, emergency fallback, CSS
corruption, safe-start, and cleanup evidence.

The gate result above is historical #15 evidence. ADR-037/ADR-038/ADR-042's
changed rule set, caption presentation, and host-anchored handoffs still
require the manual matrix and are not claimed by that run.

Evidence: ADR-032 and
`docs/research/firefox-153-content-only-activation.md`.

## Milestone M: Hardening and Firefox updates — complete (#16)

Validate and document:

- clean start, restart, session restore;
- normal, second-normal, and private windows;
- complete four-edge pointer/keyboard/focus/popup/corner matrix;
- narrow, short, ultrawide, snapped, maximized, high-DPI, browser fullscreen,
  DOM fullscreen, customize mode, reduced motion, forced colors, and
  transparency fallback;
- prompts, dialogs, notifications, extension access, Library, Downloads,
  DevTools, Browser Toolbox, and OS controls;
- tab, navigation, address/Urlbar coverage, bookmark, and download event stress;
- missing/malformed package, host, CSS, controller, component, and bridge
  failures;
- repeated lifecycle and leak checks;
- idle/interaction performance baselines;
- install, update, exact one-sided repair, disable, stale-cache recovery, and
  uninstall;
- complete dependency, resource-exposure, logging, private-window, and
  provenance review;
- one real Firefox stable transition when available.

Gate: a new contributor can reproduce installation, diagnosis, recovery,
update, and removal from the repository documentation.

The gate passed with fixed local/CI PowerShell suites, a privacy-safe aggregate
resource mode, installer repair/rollback coverage, the reconciled Firefox 153
inventory, and the procedure in `docs/firefox-update-workflow.md`. Firefox
153.0.4 remained the newest stable on 2026-08-16, so this milestone records a
same-build rehearsal and leaves the first real stable transition honestly not
run. See
`docs/research/firefox-153-mvp-hardening-update-rehearsal.md`.

## Milestone N: Nav-bar widget mirror — implementation complete, real Firefox smoke pending (#64, ADR-044)

Started from the Deferred "extension toolbar/action replacement" item with
owner approval for the bounded ADR-037 privacy relaxation. Mirror the user's
`CustomizableUI` nav-bar layout read-only in the Fennevia top row with
project-owned components: extension action buttons (real icon, badge, name),
pinned built-in buttons (live or version-aware packaged Firefox icon, then a
narrow generic fallback), and
spacers as gaps. Native customize mode was the only editor in this milestone;
listeners plus a bounded attribute observer republish revision snapshots.
Extension popups anchor on the clicked project button through
`PanelUI.showSubView` and the ADR-042 hold path. The capability is optional
and never joins activation health. CustomizableUI writes, drag editing,
panel-content cloning, and overflow mirroring stay deferred to ADR-045.

Gate: CI passes with focused bridge/adapter coverage; the real Firefox rows in
`docs/testing-and-recovery.md` §6.8 are recorded honestly (currently
`not run`). Plan: `plans/005-topbar-widget-mirror.md`; evidence:
`docs/research/firefox-153-toolbar-widget-mirror.md` and
`docs/research/firefox-153-154-toolbar-widget-activation.md`.

## Milestone O: Fennevia-owned customize mode — implementation complete, real Firefox smoke pending (ADR-045)

Deprecate the ADR-044 mirror as the only widget source. The toolbar-widgets
controller becomes layout-driven across all four edges, exposes the complete
current CustomizableUI inventory as an opaque-token palette, adds Fennevia
`show-bookmarks` / `show-downloads` / `show-translate` widgets
(`show-downloads` opens Firefox's `#downloadsPanel`; `show-translate` opens the
Firefox-owned full-page translation panel), and accepts a fixed edit set with
a revision guard. A project-owned editor drawer under the top panel performs
all editing. Profile-local `fennevia.customize.layout` / `.style` prefs persist
versioned JSON. Owner-approved bounded writes adopt widgets onto the collapsed
nav-bar and restore them on removal or reset. Native customize mode remains
available through the Firefox application menu, complete native reveal, and
fail-open. Editing is optional and never joins activation health.

ADR-047 keeps those write and persistence contracts and changes only the
editor: a shell-owned customize session holds all four edges with the existing
popup hold, live widget zones become HTML5 drop targets, and the top-host
drawer is the unused-widget palette plus style. Keyboard Delete, Ctrl+Arrow,
and palette Enter remain required. Native-area `CustomizeMode` drag stays
deferred.

ADR-054 extends the existing version-1 `fennevia.customize.style` payload with
global interaction settings. In-window and window-leave hide delays are each
bounded to `100–5000 ms`, temporary programmatic reveal duration to
`400–10000 ms`, and edge trigger thickness to `6–24 CSS px`. Shortcut-tip
duration is bounded to `0–10000 ms`, where zero omits the hint. Old payloads use
the defaults `300 ms`, `800 ms`, `1200 ms`, `600 ms`, and `12 CSS px`.
Non-null/null pointer destinations select the two hide delays, with window blur
as a fallback. The values reconfigure the existing #31 controller, timer, CSS
hint animation, hit strips, and corner arbitration; they do not create
per-feature UX systems, and focus/keyboard/popup holds remain authoritative.

Gate: CI passes with focused model/bridge/adapter coverage; the real Firefox
rows in `docs/testing-and-recovery.md` §6.9 are recorded honestly (currently
`not run`). Plan: `plans/006-customize-mode.md`; evidence:
`docs/research/firefox-153-customize-mode.md`. ADR-046 restores localized
names and native built-in icons in that palette and in widget zones. ADR-054
adds the bounded interaction controls and their focused model/controller/build
coverage.

## Milestone P: Composable everything-is-a-widget layout — implementation complete, real Firefox smoke pending (ADR-074)

Supersede Milestone O's flat four-zone presentation without adding another
surface or Firefox-state owner. Each existing Top, Left, Right, and Bottom root
now renders one bounded recursive version-2 tree made from project controls and
features, Firefox toolbar mirrors, always-repeatable Row/Column/
Center/Expanded/Padding/Separator/Space/Flexible-space structure, and nested
orientation. Ordinary children keep natural main-axis size and start order;
only Expanded and Flexible space consume remaining room. Tabs, Bookmarks, the address
launcher, Downloads status, window controls, browser controls, Firefox
handoffs, and Customize are placeable widgets. Compatible actions and Firefox
mirrors may be repeated only behind an opt-in setting; stateful features remain
singleton. At least one Customize instance must remain on an enabled edge.

The panel roots themselves are fixed Top/Bottom Rows and Left/Right Columns.
Sole matching compatibility containers have no removable outer chrome, and
empty roots use a compact prompt over their complete drop hitbox.

Fresh profiles, malformed fallback, and Reset use ADR-084's explicit native-v2
tree: Top has navigation, Trust, an empty Expanded region, handoffs, Customize,
private indicator, and window controls; the configured tabs side has a
standard-padded site-status Address Row, expanded Tabs with integrated New Tab,
and a Separator; the other side has expanded Bookmarks; Bottom has centered
Downloads status. Live
Firefox toolbar items remain palette choices and valid v1 migration inputs,
not profile-dependent defaults. Valid saved v2 state remains user-owned.

Top remains always enabled. Left, Right, and Bottom have independent enable
preferences and retain their saved trees while disabled. Preference-enabled
empty optional roots stay hidden in ordinary browsing but are held visible as
labelled pointer-drop and keyboard-add targets during customize mode. Empty
layout chrome is an ordinary window-drag region; editing remains no-drag.
Per-node boundaries, compact structure labels, and
move/containment/axis/remove controls appear only for the deepest hovered or
directly keyboard-focused node. Cross-panel drag lifecycle cleanup removes
every target outline after exit, drop, cancel, drag end, customize close, or
disposal.

ADR-084 also places one non-focusable dark pointer barrier below every project
panel for the lifetime of customize mode. It prevents accidental website
clicks and reduces visual competition without marking Firefox content inert or
adding a host, controller, persisted setting, or content-data flow. Focused
source coverage and the complete ordinary gate are finished: the focused run
passed 53/53 and `npm run verify` passed with 433/433 Node tests, 88.71% line,
81.37% branch, and 95.79% function coverage, both PowerShell 7 and Windows
PowerShell 5.1 fixed-list suites, deterministic output, and 14/14 accepted
artifacts. Real Firefox pointer, wheel, focus, forced-color, multi-window,
private-window, and recovery rows remain pending.

The Panels/Layout tab also has a confirmed **Clean all panels** action. Cancel
does nothing; Confirm restores adopted Firefox widgets, removes every layout
node, preserves unrelated settings, and leaves one mandatory Customize widget
in Top. Reset layout remains the separate default-composition operation.

Gate: focused model/controller/frontend tests and `npm run verify` pass; the
real Firefox recursive layout, orientation, empty-panel, drag cleanup, window-
drag, popup, caption, accessibility, multi-window, private-window, and recovery
rows in `docs/testing-and-recovery.md` §6.9 remain honestly `not run`. Plan:
`plans/009-composable-widget-layout.md`.

### ADR-075 editor UX and widget-style follow-up — focused implementation complete, real Firefox smoke pending

Keep Milestone P's tree, persistence cap, bridge ownership, and HTML5 drag
engine. Add one bounded pointer-relative drag image, a subdued source
placeholder, one exact axis-aware projected insertion slot, cached pre-preview
geometry, and frame-bounded panel-edge autoscroll. One clicked/focused node may
remain selected until another selection or Escape. The palette searches
localized labels, filters the closed
All/Fennevia/Firefox/Layout categories, reports the selected click destination
and result count, and retains click/Enter/Space addition.

Add one optional closed per-instance style id only to eligible project-item
nodes. Address supports `address-only` and integrated `with-site-status` using
the existing Trust/native-popup owner. Tabs supports `tabs-only` and
`with-new-tab` using the existing final New Tab action. Defaults are omitted
from serialized v2 state, old v2 data remains valid, standalone Trust/New Tab
remain, and invalid/incompatible/stale edits fail closed. This is not arbitrary
CSS or a new feature owner.

The close button, `Escape`, and environment-driven close all converge through
the session observer and shared Top-surface dismiss path. That path restores a
valid focus origin or blurs the closing control, clears the edge holds, and does
not reveal or focus Customize again; therefore Top auto-hide does not depend on
a subsequent content click and an already-focused native dialog is preserved.

Gate: focused model/controller/palette/drag/frontend tests, lint, typecheck, and
the ordinary `npm run verify` gate; real Firefox projected-drop, autoscroll,
selection, screen-reader, forced-colors/reduced-motion, Trust popup, New Tab,
multi-window, and private-window rows remain `not run`. Plan:
`plans/010-customize-mode-drag-ux.md`.

### ADR-076 single floating widget inspector — focused implementation complete, real Firefox smoke pending

Move the selected node's action toolbar and eligible Style selector out of the
recursive layout. The existing per-window customize session owns one validated
ephemeral selected instance across all four roots; close and disposal clear it.
The Top app root renders exactly one project-owned inspector after the central
drawer, while the selected node keeps only its boundary and direct keyboard
selector. This prevents controls from covering the widget or changing
Row/Column measurement.

Position the inspector from finite project-owned rectangles. Prefer the
content-facing side for each edge, clamp to the viewport, treat the central
drawer as a padded obstacle, and try another fitting side before accepting
overlap. Keep the inspector above existing project panel/context-menu stacking
levels, update it after scroll/resize/revision changes, and deterministically
remove every listener and observer. Enter transfers focus to the inspector;
Escape and removal restore a surviving layout focus target.

The 2026-08-27 owner follow-up reuses the shared opaque widget-drag lifecycle
to make the mounted inspector transparent and pointer-inert during every active
widget drag. This keeps underlying recursive drop targets reachable, preserves
selection and the palette removal target, and adds no pointer tracker or second
drag owner.

Gate: focused customize-session, placement-geometry, frontend-structure,
typecheck, static, and complete `npm run verify` coverage; real Firefox
cross-edge placement, central-drawer overlap, drag dodge/cancellation,
100%/200% scaling, focus, accessibility, multiple/private-window, and disposal
rows remain `not run`.
Plan: `plans/011-floating-widget-inspector.md`.

### ADR-077 panel dodge and horizontal-feature follow-up — focused implementation complete, real Firefox smoke pending

Persist one closed version-3 panel enum with four modes:
`single-dynamic`, `single-reserved`, `multiple-dynamic`, and
`multiple-reserved`. Versions 1 and 2 migrate to `multiple-dynamic`. Single
modes converge ordinary reveals through the existing controller; Firefox popup
holds stay authoritative and the existing newly-opened-tab timer is the sole
bounded concurrency exception. Reserved modes use effective optional-edge
enablement on the one frame to retain `Top > sides > Bottom` lanes even while a
neighbor is hidden.

Tabs, Bookmarks, and Downloads status render inside one zero-minimum,
axis-aware feature root. Horizontal Tabs keeps its summary and integrated New
Tab action intrinsic and scrolls its shrinkable partitions; Column behavior
stays full-width and vertically bounded. Address keeps its existing bounded
capsule contract.

Gate: focused model/controller/persistence/frontend/tab tests and the ordinary
`npm run verify` gate; real Firefox four-mode, popup/focus, Top/Bottom Tabs,
large-widget wrapper, narrow/short, multi-window, private-window, and recovery
rows remain `not run`. Plan:
`plans/013-configurable-panel-dodge-and-horizontal-features.md`.

### ADR-078 feature-first palette and layout Guide — focused implementation complete, real Firefox smoke pending

Add closed `feature` and `feature-companion` palette presentation kinds for
four fixed primary/action pairs. The Main features category sorts first, uses
wide primary and adjacent compact companion tiles for complete groups, and
retains one shared DOM, focus, search, click, keyboard, and drag order.
Incomplete groups use full-row or normal compact flow instead of reserving
holes. Already-placed singleton entries remain absent instead of becoming
disabled duplicates.

Add an optional fifth Guide tab to the existing drawer. Packaged English and
Traditional Chinese text explains Top/Bottom Row and Left/Right Column roots,
Center/Expanded/Padding, Space/Flexible space/Separator, three default-derived
recipes, paired actions, exact placement, the floating inspector, and recovery.
It adds no preference, popup, overlay, timer, native dependency, or network
content.

Gate: focused palette/controller/validation/i18n/frontend/source-structure
tests and the ordinary `npm run verify` gate; real Firefox paired layout,
search-only results, narrow/short reflow, 200% text, forced colors, keyboard,
screen-reader, and multi-window rows remain `not run`. Plan:
`plans/014-customize-palette-and-layout-guide.md`.

### ADR-080 narrow-window four-panel mosaic — focused implementation complete, real Firefox smoke pending

Apply one CSS-only panel mosaic at 560 CSS px and below without consulting the
compact-window root attribute. Top and Bottom use fixed matching lanes, Bottom
spans the available width, one visible side expands to at most 320 CSS px while
retaining at least 104 CSS px of opposite-side client area, two visible sides
split with a center gap, and visible or reserved Bottom state shortens both
sides above its lane. Reserved modes pre-allocate enabled lanes; dynamic modes
continue to follow visible lanes.

Keep the saved Top/Bottom Row and Left/Right Column trees. Narrow Row roots use
denser spacing, bounded inline scroll, focus scroll margins, overscroll
containment, and ordinary-mode proximity snap. Bounds also cover horizontal
Tabs/Bookmarks, vertical Downloads, Bookmark context menus, side shortcut
hints, and a viewport-clamped customize sheet. At 360 CSS px and below, tighten
the lane dimensions and density and permit a lone side to use the full available
width. Add no resize observer, setting, controller, trigger, timer, surface,
persistence, or Firefox bridge.

Gate: focused frontend source/build regression plus the ordinary
`npm run verify` gate; Firefox 153/154 retained-floor and `allowCompactWindow`,
single/dual/all-panel, all four dodge modes, customize, keyboard, 200% text,
forced-colors, second/private-window, popup, and recovery rows remain `not run`.
Plan: `plans/015-narrow-window-four-panel-ui-ux.md`.

### ADR-082 address-editing value and container padding — implementation and automated gate complete, real Firefox smoke pending

Keep the compact launcher on Firefox's committed trimmed Urlbar value. The
same required navigation bridge now validates and bounds Firefox's retained
untrimmed value separately; only a newly opened, immediately focused centered
editor uses it. Invalid proxy state uses the selected URI, hidden initial
locations remain empty, active-panel refocus preserves its draft, and raw
submission continues through `gURLBar.handleCommand()`.

Extend version-2 Row/Column nodes with one closed optional `standard` content
padding value. The existing floating inspector exposes the effective
None/Standard selector, persistence omits the default, and CSS reuses
`--fennevia-space-2`. Padding wrappers remain available as structural nodes;
free-form numbers, per-axis geometry, and arbitrary CSS remain unsupported.

The owner spacing follow-up gives only the composable launcher a fixed
`--fennevia-space-1` inline margin and subtracts the matching two-sided space
from its maximum width. Left, Right, and Bottom also use the same block margin;
Top retains its existing bounded block inset. The centered address panel is
unchanged.

Gate: the focused run passed 92/92 tests. The complete `npm run verify` gate
passed on 2026-08-27 with 433/433 Node tests, 88.66% line coverage, 81.29%
branch coverage, 95.71% function coverage, every fixed PowerShell 7 suite,
dependency audit, deterministic frontend/bridge output, and 14/14 accepted
production artifacts. The complete fixed-list suite also passed under Windows
PowerShell 5.1. The launcher-spacing follow-up reran the same complete gates
with unchanged pass counts. Real Firefox launcher/popup selection and spacing,
container alignment, narrow/high-DPI/text scaling, normal/second/private-window,
and Browser Console rows remain `not run`. Plan:
`plans/016-urlbar-editing-and-container-padding.md`.

### ADR-083 narrow Top scrollbar drag ownership — implementation and automated gate complete, real Firefox smoke pending

Firefox computes titlebar dragging as the union of visible `drag` border boxes
minus the union of visible `no-drag` boxes. The narrow Top panel therefore keeps
its existing drag declarations and adds only one pointer-transparent 12 CSS px
block-end no-drag guard over the native horizontal scrollbar hit band. Scrollbar
thumb/track input passes through; the remaining empty chrome and explicit
layout-space widgets continue to move the window.

Gate: the focused frontend source regression passed 10/10. The complete
`npm run verify` gate passed with 433/433 Node tests, 88.66% line coverage,
81.29% branch coverage, 95.71% function coverage, every fixed PowerShell 7
suite, dependency audit, deterministic frontend/bridge output, and 14/14
accepted artifacts. The fixed-list suite also passed under Windows PowerShell
5.1. Real Firefox narrow scrollbar dragging, adjacent empty-space window
dragging, normal/second/private windows, and Browser Console rows remain `not
run`. Plan: `plans/016-urlbar-editing-and-container-padding.md`.

## Owner follow-ups included in 0.20

### ADR-094 container scrolling

Wide tool Rows scroll inside their configured container; sibling address and
Tabs areas retain their position. Columns retain bounded vertical overflow,
and Tabs keeps its independent partitions. Window controls stay aligned and
sticky inside their original Row. Customize reuses its existing animation loop
for the receiving container and compensates insertion geometry for local and
ancestor scrolling. Development evidence and limits are in
`docs/research/firefox-157-scoped-container-scroll.md`.

### ADR-093 settings backup

The owner's 2026-10-01 scope confirmation covers all Fennevia layout, panel,
appearance and interaction settings. Customize > Panels now offers a bounded,
versioned local JSON export and a validated import preview with explicit
replacement confirmation. Native file selection, raw data and widget references
stay in the privileged bridge; cancellation, concurrent edits, missing widgets,
rollback and disposal have dedicated checks. The existing rendering path also
requires real widget inventory membership before exposing a saved ID as an
action. Plan: `plans/018-settings-import-export.md`; source pins and development
results: `docs/research/firefox-157-settings-transfer.md`. This is included in
`0.20.0-beta.1` with its separately approved release-matrix exception.

### Local extension loader — released in 0.20.0-beta.1

2026-11-09：`plans/020-local-extension-loader.md` 規劃使用原生 temporary-addon
API，在正常啟動時恢復使用者明確授權的本機 WebExtension。擁有者澄清目標是
使用下載的第三方擴充套件；研究後改為受管副本、啟用／停用與明確本機更新。
比較與啟動／資料語義限制見 `docs/research/local-extension-loading-options-2026-11-09.md`。
ADR-098 已記錄擁有者對同 ID 競爭限制的批准；程序共用服務、受限 bridge
及 Customize 管理入口已實作。Firefox 159.0.1 重啟、更新、ZIP、junction、
確認／取消及焦點驗證通過；完整 release matrix 未執行，詳見
`docs/research/firefox-159-local-extension-implementation.md`。
不新增通用 `.uc.js` loader 或簽章政策變更。實作 `837a5f9` 已推送 main，
Windows CI 與 CodeQL 通過。依擁有者後續要求，已發布包含 ADR-092–098 的
`0.20.0-beta.1`；發布與剩餘驗證見
`docs/research/firefox-159-0.20.0-beta.1-release-validation.md`。

## Deferred work

2026-11-08 GUI 安裝器工作已獨立規劃於 `plans/019-native-gui-installer.md`
（ADR-095）：Tauri／Svelte／Rust、Firefox 與 Profile 掃描及位置保存，
PowerShell 保留手動備援。現已實作 release-container 安裝、六種原生交易、rollback、
UAC worker、fixed WebView2 封裝與 PowerShell 共用位置保存（ADR-097）。人工發行
驗收仍依 `docs/research/tauri-installer-release-validation.md` 記錄；不增加 shell
功能或 Linux 支援承諾。

The following require separate plans and issues:

- the complete real-Firefox Urlbar provider/search-mode matrix and any future
  project-owned rich-row UI beyond ADR-061's explicit native handoff;
- Firefox View replacement;
- identity and permission panel replacement;
- extension toolbar/action replacement beyond the ADR-074 Fennevia customize
  mode (native-area drag-and-drop, panel-content cloning, overflow mirroring);
- complete bookmarks/history manager;
- complete Downloads manager and file actions;
- bookmark drag-and-drop/editing;
- a custom group editor, custom split layouts, workspaces, and container icons;
- custom titlebar and OS window controls;
- arbitrary theme editor or CSS injection;
- any `browser.xhtml` or internal-component override;
- stable release support, automatic updates, signing, attestations, and SBOM;
- Linux, macOS, touch, or tablet support without real evidence.
