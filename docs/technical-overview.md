# Fennevia Technical Overview

This guide explains how the browser shell, Firefox integration and installer
fit together. For installation and use, see the [English](../README.md) or
[繁體中文](../README.zh-Hant.md) guide.

## Current engineering status

The [current status](current-status.md) tracks the published package, tested
browser build and gaps in validation. The [module map](architecture.md#11-current-module-boundaries)
links to the active source for each layer.

The Windows installer runs separately from Firefox. [Tauri Setup](../installer/README.md)
uses a local WebView, Rust planner and a worker for file changes. The
PowerShell console also supports the six lifecycle operations. They share
saved locations and writer locks. For re-enabling or one-sided repair,
check the [source identity requirements](installation.md#4-ownership-and-conflicts).

## Product model

Fennevia uses four independently owned floating surfaces:

- **Top:** always enabled; defaults to a Row of primary browser controls,
  Trust, an empty Expanded region, Firefox-native handoffs, Customize, and
  compact window commands.
- **Configured tabs side:** independently enabled; defaults to a Column with a
  standard-padded site-status Address Row, expanded integrated-New-Tab Tabs,
  and a Separator.
- **Opposite side:** independently enabled; defaults to expanded Bookmarks.
- **Bottom:** independently enabled; defaults to a Row with centered anonymous
  Downloads status.

A fifth centred overlay contains the only custom editable address/search input.
All edge surfaces remain hidden at rest, reserve no permanent browser-content
space, and share one reveal, collision, focus, popup-hold, cleanup, and glass
design contract.

At 560 CSS px and below, that same frame reflows independently of the optional
compact-window setting. Top remains fixed, Bottom receives a full-width lane,
one visible side expands to at most 320 CSS px while preserving at least 104
CSS px of opposite-side client area for pointer exit, and two visible sides
split with a center gap. Dynamic and reserved panel policies continue to use
their existing visible/enabled attributes. At 360 CSS px and below, a lone side
may use the available width while gaps and Top/Bottom lane heights become
denser. Top/Bottom Rows keep their saved order and expose overflow through
bounded scrolling; no responsive state is persisted.

ADR-074's strict version-2 layout composes each root from project controls and
features, Firefox toolbar mirrors, nested Row/Column containers, one-child
Center/Expanded/Padding wrappers, and always-repeatable
Separator/Space/Flexible-space structure. Ordinary children keep natural size
and start order while Expanded claims remaining room. Each panel root is a
fixed base flow; a sole matching compatibility container has no redundant
editing chrome. The nearest container axis selects horizontal or vertical
feature semantics. Compatible actions and
Firefox mirrors may repeat only when the user opts in; stateful Tabs, Bookmarks,
Downloads status, address launcher, private indicator, and Customize remain
singleton. At least one Customize widget must stay on an enabled edge.

Fresh profiles, malformed-layout fallback and Reset layout use that explicit
tree. Firefox nav-bar built-ins, extension actions, spacers and springs remain
available in the palette. The default never replaces a valid saved v2 tree.
Older layouts migrate in memory. If the migrated tree exceeds a bound, the
editor displays a recovery message and preserves the original preference.
Choosing **Reset layout** discards the old layout and restores editing and
settings transfer.

While customization is open, one non-focusable project-owned backdrop darkens
the page and intercepts page-only pointer and wheel targeting. It stays below
all four edge panels, the central drawer, and the floating inspector; it does
not mark Firefox content inert, mutate native DOM, or claim modal semantics.

Fennevia customize mode supports live drag-and-drop and explicit keyboard/
button path operations. Enabled empty optional panels are hidden in ordinary
browsing but re-enabled and held visible as labelled drop/add targets while
customizing. A drag subdues its source, reserves one exact bounded insertion
slot, and autoscrolls near the owned panel edge. Drag outlines clear on actual
panel exit and every terminal path. Clicking or focusing a node selects it
across all four roots and opens one Top-root floating inspector containing its
move/containment/axis/remove and eligible Style controls. The inspector stays
outside Row/Column sizing, clamps to the viewport, avoids the central drawer
when another side fits, and restores keyboard focus to a non-selecting outer
node anchor on close/removal. Every editable widget keeps a subtle blue boundary
throughout customize mode, with hover/selection emphasis and a distinct
keyboard focus ring. Boundaries paint inside unchanged widget boxes, so they
add no layout border or minimum size. The
drawer searches localized labels and filters the closed
All/Main features/Fennevia/Firefox/Layout categories. Its first category keeps
Address/Trust, Tabs/New Tab, Bookmarks/Show Bookmarks, and Download
status/Show Downloads together as wide-primary/compact-companion pairs when
both entries are available; incomplete groups use ordinary full/compact flow
without reserved holes. The Guide tab explains fixed edge directions,
wrappers, structural widgets, recipes, editor actions and recovery without
storing onboarding state. On narrow windows the drawer becomes a viewport-clamped sheet; its
destination selector and click/keyboard placement remain usable when precise
cross-panel dragging is obstructed. Confirmed Clean all restores adopted
Firefox widgets, empties every root, and retains one Top Customize without
changing unrelated settings. Native Firefox customize mode remains available
through the application menu, and Fennevia performs only the bounded adopt/
restore writes accepted by ADR-045.

Eligible project items may persist one closed per-instance style id. Address
selects address-only or an integrated site-status/Trust action; Tabs selects
tabs-only or the existing New Tab action after the final tab. Missing style
fields use registry defaults, explicit defaults are omitted from persistence,
and incompatible ids are rejected. Standalone Trust and New Tab widgets remain
available. No arbitrary CSS, class name, geometry, or native owner enters the
style field.

Outside customize mode, Space, Flexible space, separators, empty containers,
and unoccupied layout gaps feed the shared native-window drag candidate.
Interactive descendants and the active editor remain no-drag.

Fennevia's owned palette also includes `show-bookmarks`, `show-downloads`, and
`show-translate`. The translation widget opens Firefox's built-in full-page
translation owner on the clicked project host. Its narrow popup route remains
active until Firefox's asynchronously created panel is actually shown; Firefox
retains all language, model, settings, error, focus, and translation behavior.

Appearance and interaction customization are deliberately bounded.
Profile-local settings may adjust panel and window backgrounds, text, border,
saturation, shadow, and motion values. They may also set the in-window hide
delay (`100–5,000 ms`), window-leave hide delay (`100–5,000 ms`), temporary
programmatic reveal duration (`400–10,000 ms`), shortcut-tip duration
(`0–10,000 ms`, where zero hides it), and edge trigger thickness
(`6–24 CSS px`). The interaction defaults are `300 ms`, `800 ms`, `1,200 ms`,
`600 ms`, and `12 CSS px`; old version-1 style payloads receive those defaults.
The shell distinguishes a non-null in-window pointer destination from a null
window exit and retains `blur` as the stuck-pointer fallback. Color defaults
resolve to Firefox chrome design tokens so Light, Dark, and System chrome remain
authoritative defaults. This is not an arbitrary CSS or geometry editor.

The edge context menu offers **Show original Firefox toolbar** when
available. **Open Firefox address bar** reveals and focuses the complete
Urlbar. Returning focus to web content and closing native panels restores
the content-only resting view.

**Panels → Settings backup** exports layout, panel, appearance and
interaction settings. Import previews replacements and missing widget
references. **Local extensions** manages separate, trusted Firefox-compatible
packages. Extension files and data stay outside the settings backup. See the
[local extension guide](local-extensions.md) for restoration limits.

## Architecture summary

```text
Stock Firefox
  └─ minimal AutoConfig bootstrap
      └─ register the fixed Chrome Registry package
          └─ chrome://fennevia/content/...
              ├─ process runtime and per-window lifecycle
              ├─ health gate, safe start, emergency fallback
              ├─ typed Firefox bridges
              │   ├─ tabs
              │   ├─ navigation and address state
              │   ├─ Urlbar permission/action coverage
              │   ├─ native Urlbar result projection and opaque execution
              │   ├─ fixed native browser-tool handoffs
              │   ├─ Places/bookmarks
              │   ├─ Downloads
              │   ├─ toolbar widgets and bounded customize actions
              │   ├─ settings transfer
              │   └─ normal-window access to the optional local extension service
              ├─ locale selection and en / zh-Hant catalogs
              └─ Svelte frame with five project-owned roots
                  ├─ top: mandatory composable widget tree
                  ├─ left/right: independent optional composable trees
                  ├─ bottom: independent optional composable tree
                  └─ centred address/search overlay
```

Firefox continues to own `gBrowser`, web-content containers, SessionStore,
Places, Downloads, commands, principals, permissions, dialogs, notifications,
native popups, DevTools, security-sensitive prompts, and the OS window command
implementation. Fennevia owns its frame and descendants, bounded profile-local
settings and managed local extension copies. The bridge performs the
approved `CustomizableUI` adopt/restore operations and delegates temporary
extension installation to Firefox. ADR-061 allows bounded per-window result
fields and opaque action tokens in memory while the popup is active.
Firefox still owns query contexts, engines, registered providers, ranking,
private/search-suggestion policy, telemetry, principals, and destinations.

Native UI is never deleted during startup. Durable visibility changes only
after every required host, stylesheet, controller, bridge capability, and
frontend root passes the bounded health gate. ADR-050 may collapse the same
toolbox surfaces at first paint with a 2,000 ms self-expiring author sheet so
the original topbar does not flash; that sheet yields to `failed`,
`suspended`, emergency fallback, and the health deadline. Any unsupported,
failed, or disposed state removes the active gate and exposes native Firefox UI.

## Technology and support choices

- **Browser:** official stock Firefox rather than a maintained source fork.
- **Release scope** — Windows x64, stock Firefox release channel. Consult the
  [tested build and installer threshold](current-status.md#at-a-glance)
  before updating.
- **Bootstrap:** AutoConfig only for fixed manifest registration and one fixed
  privileged entry.
- **Runtime:** privileged `.sys.mjs` modules with one process runtime and
  deterministic per-window ownership.
- **Firefox integration:** small typed bridges under `src/firefox/`; no native
  handles enter Svelte or serializable application state.
- **Source organization:** feature folders separate public contracts,
  validation, controllers, native support, UI surfaces, and deterministic
  cleanup. Existing top-level imports remain stable facades rather than
  parallel implementations.
- **UI:** Svelte 5 with TypeScript, compiled into deterministic project-owned
  XHTML roots. Hosts and structural nodes remain XHTML; only explicit
  reviewed caption/generic icon exception subtrees use SVG; exact
  native-equivalent icons use decorative XHTML mask spans backed by fixed
  packaged Firefox resources.
- **Build** uses [Bun](development-setup.md#2-prerequisites) for dependencies,
  scripts and tests. Vite emits byte-reproducible output without a CDN, HMR,
  source maps, extra runtime chunks or network-loaded executable dependencies.
- **Styling and interaction:** frame-scoped component CSS, Firefox chrome
  design tokens as the default color source, bounded profile-local appearance,
  motion, reveal timing, and trigger-size values, with solid,
  reduced-transparency, reduced-motion, and forced-colors fallbacks. Timing
  values reconfigure the shared edge controller; they do not add timers.
- **Localization:** shell-owned English and Traditional Chinese catalogs chosen
  from Firefox UI locale; native Firefox strings remain Firefox-owned. Until a
  Simplified Chinese catalog exists, every `zh-*` locale maps to Traditional
  Chinese.
- **Deliberate omissions:** no generic `.uc.js` loader, component library,
  Tailwind, Shadow DOM, runtime updater, telemetry, remote configuration, or
  arbitrary user CSS/layout engine.

## Goals

- Build a distinct content-first Firefox interface without maintaining a Firefox
  fork.
- Keep custom surfaces hidden at rest with no permanent content margins.
- Localise Firefox-internal breakage behind small, testable bridge modules.
- Preserve immediate recovery that does not depend on Svelte.
- Keep privileged artifacts deterministic, local, bounded, and reviewable.
- Preserve Firefox-owned security infrastructure and complete native access.
- Offer bounded widget placement, appearance, and edge-interaction controls
  without turning the privileged shell into an unrestricted customization
  loader.
- Maintain an evidence-based stable-update workflow.

## Non-goals

- A general-purpose userChrome/userscript loader.
- Compatibility branches for historical Firefox versions.
- A reimplementation or replacement of Firefox's Urlbar providers, ranking,
  search-suggestion engine, Firefox View,
  permissions, bookmark management, Downloads management, SessionStore, or
  extension actions. ADR-061 only projects results from Firefox's existing
  provider pipeline and delegates execution back to Firefox.
- Replacement of Firefox/OS window-command ownership or removal of the retained
  native caption nodes. Project-owned controls may invoke those native command
  owners under ADR-037 and must preserve fail-open access.
- A complete `browser.xhtml` override.
- A branded Firefox fork, Inno/NSIS/MSI product installer, automatic update
  channel, or commercial support product. The PowerShell console in
  `scripts/fennevia.ps1` remains the development TUI. ADR-095 through ADR-097
  define the native release installer. The ADR-049 WinForms script remains a
  legacy manual fallback.
- An unrestricted CSS editor or unbounded geometry/layout-expression builder.
- Pixel-for-pixel reproduction of Firefox, `my-firefox-custom`, Arc, Edge, or
  another browser.

## Opinionated structure and bounded customization

The UI and UX deliberately follow the author's content-first preferences. The
four edge hosts, always-enabled Top path, hidden-at-rest behavior, reveal model,
native-ownership boundaries, and interaction hierarchy remain product
decisions rather than a fully user-programmable shell.

The layout, panel and style preferences have separate schemas. They are
validated and size-limited. The layout may reference Firefox widget IDs
so that placements survive a restart. A settings export can therefore
identify extensions. It excludes browsing data, managed extension files and
extension storage. The [architecture](architecture.md#4-firefox-bridge)
and [privacy rules](security-and-privacy.md) describe the constraints.

`yutinglia/my-firefox-custom` may be consulted for desired capabilities and broad
visual ideas such as edge activation, delayed hiding, glass surfaces,
right-side bookmarks, and download progress. It is not an implementation
template. Fennevia does not copy its `.uc.js` code, selectors, IDs, classes,
timers, globals, numeric values, native-DOM strategy, loader assumptions, module
layout, or visual composition.

## Where to go deeper

- [Current project status](current-status.md)
- [Architecture](architecture.md)
- [Architecture decisions](architecture-decisions.md)
- [Firefox internals map](firefox-internals-map.md)
- [Testing and recovery](testing-and-recovery.md)
- [Firefox stable-update workflow](firefox-update-workflow.md)
- [Security and privacy](security-and-privacy.md)
- [Operational security controls](security-controls.md)
- [Master plan](../plans/000-master-plan.md)
- [Shell roadmap](../plans/002-shell-roadmap.md)
- [Single-line toolbar plan](../plans/004-single-line-toolbar-ui-ux.md)
- [Codebase modularization plan](../plans/007-codebase-modularization.md)
- [Research and validation records](research/)
