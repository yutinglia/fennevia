# Architecture Decisions

This file records the active high-level decisions. Add a new entry for a major change rather than silently rewriting historical reasoning. Mark an older decision as superseded when a later decision replaces it.

## ADR-001: Use stock Firefox, not a source fork

**Status:** Accepted

Use the official Firefox binary and install the custom shell through AutoConfig, Chrome Registry registration, and a privileged runtime.

**Reasoning:** This avoids downloading, compiling, merging, branding, and releasing the full Firefox source tree. The tradeoff is dependence on unsupported internal APIs and the limits of runtime hooks.

## ADR-002: Do not build a general-purpose userChrome loader

**Status:** Accepted

The bootstrap does not scan `.uc.js`, parse userscript metadata, or provide arbitrary-script sandbox and compatibility behavior.

**Reasoning:** This repository contains one controlled application. Generic discovery, legacy compatibility, cache abstraction, and arbitrary userscript execution are unnecessary attack surface and maintenance cost.

Alice0775, fx-autoconfig, and similar projects are compatibility research sources only.

## ADR-003: Use Chrome Registry as the resource boundary

**Status:** Accepted and validated by Phase 1; package label superseded by
ADR-017; mapping policy amended by ADR-016

Reserve project-owned `chrome://my-firefox-shell/` and `resource://my-firefox-shell/` namespaces so privileged modules, UI assets, and styles do not depend on absolute file paths. Register only mappings with a concrete consumer and reviewed inventory.

Phase 1 validated Chrome package registration, immediate import, cache behavior, default content denial, and complete removal on Firefox 153.0.4. The initial manifest registers only the required Chrome content package.

The namespace literals above record the placeholder identity used by the
original Phase 1 experiment. ADR-017 changes the active package label to
`fennevia` without changing this resource-boundary decision.

## ADR-004: Do not override `browser.xhtml` during the initial roadmap

**Status:** Accepted

Keep Firefox's main-window markup and includes. Add isolated project-owned hosts after load and later hide only replaced visible native UI.

**Reasoning:** A complete override would require tracking every upstream structural and security change, making maintenance resemble an uncompiled fork and risking omission of startup, dialog, popup, and security infrastructure.

## ADR-005: Use isolated frontend islands

**Status:** Accepted

The frontend framework mounts only into project-created XHTML roots. Firefox-owned DOM is never reconciled by the framework.

Svelte 5 is the initial candidate and must pass a production-build and XHTML lifecycle spike. A failed Svelte spike may replace the frontend implementation without changing bootstrap and bridge contracts.

## ADR-006: Access Firefox internals only through bridges

**Status:** Accepted

Dependencies on `gBrowser`, Services, Places, SessionStore, Downloads, commands, native DOM, and related internals are concentrated in `src/firefox/` and a minimal amount of runtime bootstrap code.

**Reasoning:** Firefox update fixes remain localized, while UI state and components remain testable and replaceable.

## ADR-007: Hide native UI behind a health gate; do not delete it

**Status:** Accepted; first-paint pending hide added by ADR-050

Set the durable active state only after frontend mount and required capability
checks succeed. CSS hides native visible UI for the rest of the session only
while active. A process-scoped, self-expiring startup sheet may collapse the
same surfaces before `active` so first paint does not show the native toolbox;
that sheet yields immediately to `failed`, `suspended`, emergency fallback, and
the 2,000 ms health deadline. Failure leaves native UI usable.

**Reasoning:** Firefox code may continue to rely on native elements, and the
retained DOM provides a recovery path. Showing native chrome until health
completes caused a first-paint flash; ADR-050 removes that flash without
deleting native DOM or making a dead runtime fail closed.

## ADR-008: Isolate overrides and default to zero

**Status:** Accepted

`patches/` starts empty. Any manifest override, monkey patch, or internal script replacement requires a dedicated issue, source pin, tests, update process, and removal plan.

## ADR-009: Latest stable only; Windows first

**Status:** Accepted

Development guarantees only the current Firefox stable. The first install and test workflow targets Windows. Do not add historical-version compatibility branches. Do not claim cross-platform support before testing it.

## ADR-010: Generated artifacts are not the source of truth

**Status:** Accepted

Production JavaScript and CSS are generated from TypeScript, Svelte, and source styles. Never hand-edit `dist/`. Builds must be deterministic and free of runtime CDN or dev-server dependencies.

## ADR-011: Failure must expose native Firefox UI

**Status:** Accepted; pending-hide fail-open path extended by ADR-050

Unknown, timeout, partial, or failed states do not keep a durable native-UI
hide. The startup hide sheet self-expires at the health deadline and is
unregistered when the process runtime stops or fails to start. Emergency
fallback and safe start remain release gates rather than optional convenience
features.

**Reasoning:** The project modifies the primary browser control surface with
system-principal code. A closed failure mode could make recovery impractical.

## ADR-012: No runtime remote executable dependencies

**Status:** Accepted

The installed runtime does not fetch executable JavaScript, CSS, fonts, configuration, templates, analytics scripts, or updates from remote endpoints.

**Reasoning:** Remote content would expand the privileged attack surface, reduce reproducibility, and complicate offline recovery.

## ADR-013: Minimize and redact diagnostics

**Status:** Accepted

Normal diagnostics exclude complete URLs, page titles, search text, history, profile paths, cookies, tokens, and private-window state. More detailed debugging requires explicit local opt-in and must not become a network telemetry path.

## ADR-014: Preserve Firefox security-sensitive UI until separately reviewed

**Status:** Accepted

Permissions, authentication, certificates, file pickers, extension installation, download safety, and other security-sensitive prompts remain native Firefox infrastructure during the initial roadmap.

**Reasoning:** Replacing these surfaces safely is a separate security project and is not required to replace the everyday visible shell.

## ADR-015: Default Chrome and resource exposure to zero

**Status:** Superseded in part by ADR-016; package label superseded by ADR-017;
the minimal initial-manifest decision remains accepted

Reserve both project-owned namespaces, but initially register only `content my-firefox-shell ...` without `contentaccessible=yes`. Omit a `resource://my-firefox-shell/` alias until a dedicated review defines an exact inert/public file inventory and validates access from ordinary web content.

**Historical reasoning (superseded):** Mozilla's Chrome Registration documentation used during Phase 0.5 says `contentaccessible=yes` explicitly exposes a content package to untrusted references and separately warns that web content is not prevented from including files at `resource:` aliases. A dedicated project name prevents namespace collision; it does not create a privilege boundary.

Privileged modules, source maps, debug artifacts, diagnostics, and private assets must not be placed in a resource alias. Any later alias or content-accessibility flag is a security-review trigger and must include the exact manifest lines, mapped file inventory, callers, content-context tests, and removal behavior.

The statement above about default `resource:` access came from the older `build/docs/chrome-registration.rst` wording. Firefox 153's newer `toolkit/docs/internal-urls.md` and the Phase 1 runtime test establish the replacement policy in ADR-016; this historical reasoning is retained rather than silently rewritten.

## ADR-016: Follow Firefox's current internal-URL access model and omit unused mappings

**Status:** Accepted; active package label superseded by ADR-017

Firefox 153 treats both `chrome:` and `resource:` mappings as privileged-only by default. A manifest `contentaccessible=yes` flag deliberately hole-punches that boundary and exposes the mapped package to web content.

The Phase 1 manifest therefore contains only:

```text
content my-firefox-shell content/
```

It omits `resource`, `skin`, `locale`, `style`, `override`, and `contentaccessible=yes`. The resource alias is omitted because there is no Phase 1 consumer and the smallest registered surface is easiest to audit, not because a default resource mapping is content-accessible.

**Reasoning:** The supported Firefox 153 source revision `54be19de0e08edff0b797e55fd935dd3978b0a6d` documents the default restriction in `toolkit/docs/internal-urls.md`. An ordinary loopback HTTP page also failed to fetch the project Chrome entry in the real spike. Any later mapping requires a concrete consumer, exact file inventory, current-source review, ordinary-content access test, and removal test. `contentaccessible=yes` remains rejected without a dedicated security issue.

The manifest line above is the exact historical Phase 1 declaration. The
active equivalent after ADR-017 is `content fennevia content/`; declaration
semantics and exposure requirements are unchanged.

## ADR-017: Adopt the Fennevia project and package identity

**Status:** Accepted

Replace the provisional `my-firefox-shell` identity with **Fennevia** before
the installer makes paths and ownership records durable. Active project-owned
identifiers are:

```text
Fennevia
fennevia
chrome://fennevia/
resource://fennevia/        # reserved; still omitted until a real consumer
fennevia.safeStart
[Fennevia <subsystem>]
data-fennevia-*
```

The AutoConfig files are `defaults/pref/fennevia.js` and `fennevia.cfg`; the
profile package is `chrome/fennevia/`. Development-only profile state moves to
the separately marker-owned `%LOCALAPPDATA%\fennevia\profiles\fennevia-dev`
root.

**Reasoning:** The old name was an implementation placeholder. Selecting the
product identity before issue #4 avoids baking a temporary label into install,
update, ownership-manifest, and removal contracts. This changes names only:
the minimal AutoConfig chain, privileged boundary, fail-open behavior,
content-access policy, and omitted resource alias remain the same.

No dual Chrome namespace, preference alias, marker adoption, or automatic
deletion of the old development root is added. The project has no released
installer or supported user migration to preserve, and silently adopting or
removing a differently named profile would weaken ownership checks. Historical
Phase 1 literals remain in their research record and in the superseded portions
of these decisions.

## ADR-018: Use a manifest-driven dual-root transaction for package lifecycle

**Status:** Accepted

Stabilize the Phase 1 installable source at `program/` and
`profile/chrome/fennevia/`, with `package-manifest.json` as the sole versioned
path and SHA-256 inventory. Install identical ownership records below
`<PROGRAM>/.fennevia/` and `<PROFILE>/.fennevia/`; each record binds one
installation UUID, package version/state, source-manifest hash, exact files,
installed relative paths, and only the profile directories created by the
package action.

Every non-empty mutation uses marker-owned same-volume transaction roots. It
stages and verifies new bytes, backs up only ownership-proven existing files,
writes a relative-path/hash recovery journal, rechecks old hashes before
replacement, rolls back caught partial failure, and rejects later actions while
transaction residue exists. Hard disable moves the AutoConfig preference out of
the active `defaults/pref/*.js` set and therefore does not depend on a working
manifest or runtime entry. Startup-cache mutation remains evidence-driven and is
never part of normal file cleanup.

**Reasoning:** Installation spans a Firefox program and one explicitly selected
profile, so a single-root copy script cannot prove atomicity or safe removal.
Byte-identical records prevent either root from silently claiming a different
installation. Exact hashes distinguish owned content from same-name foreign or
manually changed files. Same-volume staging and journals make ordinary failure
rollback deterministic and interrupted-operation recovery inspectable without
recording absolute personal paths.

The installer never adopts arbitrary customizations, scans for generic scripts,
chooses a default/registered profile, recursively removes a Firefox, profile, or
general `chrome` parent, or clears arbitrary cache directories. The Windows-first
development workflow and its current copied-program support boundary are
documented in `docs/installation.md`.

## ADR-019: Manage browser windows at Firefox delayed startup with strict project-owned cleanup

**Status:** Accepted and validated on Firefox 153.0.4

Keep one process-global Fennevia runtime. Its `WindowManager` first registers
for `browser-delayed-startup-finished`, then enumerates already-existing
`navigator:browser` windows. It accepts only an open top-level chrome window
whose exact document is `chrome://browser/content/browser.xhtml`, exact root
`windowtype` is `navigator:browser`, and delayed-startup flag is true. A weak
identity set allows at most one initialization attempt per window.

Normal and private browser windows receive the same base lifecycle. Firefox's
`PrivateBrowsingUtils.isWindowPrivate()` performs classification before any
initializer runs. Every context has a process-local random UUID, an
`AbortSignal`, and a cleanup registry. Window unload and process-runtime stop
abort pending work and deterministically dispose all registered resources;
stop is idempotent. A late asynchronous initializer result is disposed
immediately and cannot revive a closed record.

**Reasoning:** Firefox 153 sets the delayed-startup flag, resolves its startup
promise, and then publishes the browser-specific observer topic. Firefox's own
`EveryWindow` module uses the same enumerator and readiness boundary. Registering
before enumeration closes the discovery race, while exact browser identity
checks avoid the generic dialog/document handling carried by customization
loaders. A project-owned manager is retained instead of importing
`EveryWindow` because Fennevia requires explicit runtime stop, cancellation,
privacy-safe window identity, initialization-failure rollback, and a future
host initializer contract.

This decision adds no generic script discovery, historical Firefox branches,
Svelte UI, host elements, native-UI hiding, Chrome Registry mapping, override,
runtime network behavior, or third-party dependency. The pinned research,
canary differences, automated tests, real normal/private-window matrix, and
fail-open injection are recorded in
`docs/research/firefox-153-window-lifecycle.md`.

## ADR-020: Attach three validated XHTML islands without taking native DOM ownership

**Status:** Superseded by ADR-026 for the production host shape; retained as
validated historical evidence for the initial three-island spike

For each managed normal or private browser window, create exactly three
project-owned XHTML hosts only after validating the exact `browser.xhtml`
document, namespaces, parents, and source-backed child order:

- a visible primary `section` as a direct `body` child immediately before
  `#browser`;
- a hidden sidebar `aside` immediately before `#tabbrowser-tabbox` under
  `#browser`;
- a hidden, inert, pointer-transparent overlay `div` immediately before
  `#a11y-announcement` under `body`.

Fennevia owns only each host and its descendants. It does not move, replace,
remove, reconcile, or hide the navigator toolbox, browser content, native
sidebar, tabbox, modal dialog, accessibility/fullscreen anchors, titlebar, or
window controls. The initial primary surface contains only normalized,
non-browsing diagnostic text. There is no Shadow DOM, framework mount, active
gate, or new Chrome Registry mapping in this decision.

Every host controller has explicit create, attach, detach, reattach, and
dispose transitions. Duplicate project IDs are treated as a collision rather
than adopted. Any missing or changed insertion point rolls back exact project
node references and emits an allowlisted DOM path plus Firefox version/build
before the existing outer bootstrap boundary fails open to native UI.

**Reasoning:** Firefox 153's stock document is XHTML with mixed XHTML/XUL
children. The native toolbox and browser are body siblings, while native
sidebar and tab content infrastructure remain children of `#browser`.
Dedicated XHTML islands preserve a strict future frontend ownership boundary;
placing the visible host between the toolbox and browser participates in the
existing body flex column without covering native titlebar controls or web
content. A hidden overlay cannot intercept prompts, and retaining Firefox's
native modal top layer preserves security UI.

The stock-DOM snapshot, current-source links, rejected placements, Browser
Toolbox Inspector evidence, privacy review, failure injection, and cleanup
matrix are recorded in `docs/research/firefox-153-shell-hosts.md`.

## ADR-021: Gate activation behind an explicit fail-open health lifecycle

**Status:** Accepted and validated on Firefox 153.0.4

Give each managed browser window one project-owned lifecycle with validated
`created`, `mounted`, `healthy`, `active`, `failed`, and `disposed` states. The
root markers are cumulative through `active`; `failed` is exclusive; disposal
removes every marker. Only `healthy -> active` is legal, and issue #7 deliberately
has no production caller that activates or hides native UI.

Health is bounded by a 2,000 ms deadline and requires exact host ownership and
placement, XHTML descendants, usable project CSS, a registered recovery
handler, declared capability success, and a literal successful health result.
Any exception, false/invalid result, timeout, illegal transition, missing CSS,
or missing capability clears the active marker before deterministic reverse
cleanup and emits a privacy-safe fixed phase/code with Firefox version, build
ID, and redacted stack.

Register `Ctrl+Alt+Shift+F12` directly on each privileged browser window with
capture and `mozSystemGroup`. Its synchronous fallback owns no Svelte, app, or
bridge dependency and disposes only that window's project lifecycle. Keep the
existing `fennevia.safeStart` AutoConfig preference and Firefox safe-mode check
ahead of manifest lookup, registration, and module import. Therefore safe start
works even when a runtime module is missing.

**Reasoning:** A CSS-only or frontend-owned escape path can fail with the shell
it is meant to recover. An explicit state machine makes activation auditable;
the early preference handles startup breakage, while the system-group key
handles a mounted or active runtime. Stock Firefox uses unmodified F12 for
DevTools and exposes user-customizable shortcuts, so the four-modifier binding
minimizes but cannot eliminate collision risk. Windows is the only tested
platform; other platforms require a separately sourced native-key test.

No dependency, manifest mapping, remote behavior, native DOM removal, loader
compatibility layer, or production failure-selection hook is added. Source and
runtime evidence, rejected loader baggage, failure matrix, and recovery
procedure are recorded in
`docs/research/firefox-153-shell-health-recovery.md`.

## ADR-022: Load one tree-fragment Svelte IIFE in each browser-window global

**Status:** Accepted and validated on Firefox 153.0.4

ADR-026 supersedes only the original one-root/primary-host mounting shape. The
tree-fragment IIFE, one-shot registration, extracted local CSS, and official
mount/unmount decisions remain current for four independent roots.

Compile the issue #8 smoke frontend from Svelte 5 and TypeScript with Vite
library mode into one fixed classic IIFE, one extracted component stylesheet
module, and one generated third-party notice. `WindowShell.sys.mjs` loads only
`chrome://fennevia/content/shell/ShellApp.js` synchronously into the owning
browser-window global with `Services.scriptloader.loadSubScript`. A temporary
non-enumerable registration callback accepts exactly one frozen three-function
frontend API, is deleted in `finally`, and the captured API is retained only in
a private `WeakMap` until official Svelte unmount.

Use Svelte's maintained `fragments: "tree"` compiler option. The default HTML
fragment strategy populated a template through `innerHTML`; in Firefox's
XML/XHTML `browser.xhtml` document, the resulting traversal reached a node from
the wrong DOM assumptions and failed at `Node.nextSibling`. Tree fragments
construct and clone DOM nodes directly and passed ordinary element,
`HTMLTemplateElement.content`, conditional-render, event, unmount, and remount
checks without a Svelte runtime patch.

Extract component CSS, convert it into a static local module, and attach it only
beside the project-owned mount target. Every authored selector remains rooted
under `#fennevia-shell-app-root`; no global reset or native selector is emitted.
Plain component CSS is sufficient for the spike, so Tailwind, Shadow DOM,
runtime stylesheet registration, and a component library are not adopted.

The build runs twice in isolated OS temporary directories and requires
byte-identical output before replacing the exact owned shell directory. It
disables source maps, HMR, module preloading, and code splitting; rejects
unexpected files and runtime endpoints; converts Svelte's fixed documentation
URLs to local error codes; and synchronizes generated hashes into the package
manifest. Missing, throwing, invalid, or incomplete frontend code fails before
`healthy`, removes partial project nodes/styles, and leaves all native Firefox
UI visible.

**Reasoning:** A shared privileged ESM global does not provide the target
window bindings expected by Svelte's browser runtime. Loading a fixed local
classic script into each validated browser-window global supplies those
bindings and naturally isolates Svelte state per window. This is a narrow
runtime adapter, not arbitrary script discovery, metadata parsing, a generic
loader, or a remote module mechanism. The exact dependency review, rejected
alternatives, first causal errors, source references, and real-Firefox matrix
are recorded in `docs/dependency-reviews/frontend-toolchain-2026-08-15.md` and
`docs/research/firefox-153-svelte-build.md`.

## ADR-023: Use one generated, context-scoped Firefox boundary per window

**Status:** Accepted and validated on Firefox 153.0.4

Keep the typed source boundary in `src/firefox/bridge-boundary.ts` and compile
it into one fixed private ESM,
`chrome://fennevia/content/firefox/BridgeBoundary.sys.mjs`.
`WindowShell.sys.mjs` creates one instance from the existing per-window
`WindowManager` context, retains it only in a private frame-keyed record, and
disposes it through the same reverse lifecycle as the Svelte frontend and host.
The active context ID and native window are exclusive until disposal, so a
normal, second, or private window cannot reuse another window's bridge.

Probe the exact current symbols needed by the next tabs/navigation slices:
`window.gBrowser`, `gBrowser.tabs`, `gBrowser.tabContainer`, and
`gBrowser.selectedBrowser` are required;
`gBrowser.selectedBrowser.webNavigation` is an explicit optional presence
probe until navigation consumes and revalidates it. Required failure occurs
inside the #7 health check and produces a typed fixed-code error with phase,
symbol, Firefox version/build, and window kind. It removes all project state
while native UI remains visible. Optional absence does not fail or partially
activate a window.

Native handles remain private to context-scoped registries. Their opaque IDs
include a process-local registry generation, remain stable only while owned,
and distinguish malformed, stale, and cross-context use. Public snapshots and
diagnostics contain only primitives, fixed enums, counts, capability names, and
symbols. Every subscription and boundary-owned cleanup has an idempotent
disposer; disposal continues through the complete owned set before surfacing a
typed cleanup failure.

Enforce the other side of the boundary with ESLint: `src/shell/` and ordinary
`src/app/` modules cannot import `src/firefox/`, reference privileged Firefox
globals, or dereference known Firefox-owned global properties. No bridge value
is passed into Svelte in this issue. The module supplies only the foundation
needed by issues #10 and #12; it contains no tab UI, navigation UI, generic
service container, persistence, compatibility branch, global debug API, or
native-UI hiding.

**Reasoning:** Firefox documents `gBrowser` as one object per browser window,
and Firefox 153 constructs it before ordinary browser-window consumers while
its tab collection, event target, selected browser, and web-navigation surface
remain native objects. Capturing those objects inside one validated privileged
context localizes update risk and prevents the UI state model from acquiring
system-principal handles. A generated ESM keeps TypeScript as source of truth
and brings the bridge under the deterministic package gate without adding a
runtime dependency or new Chrome Registry exposure. Source, canary, failure,
cleanup, and real normal/second/private-window evidence is recorded in
`docs/research/firefox-153-bridge-boundary.md`.

## ADR-024: Reconcile immutable tab snapshots from `gBrowser.openTabs` events

**Status:** Accepted and validated on Firefox 153.0.4

Build one typed tabs controller inside each issue #9 boundary. Keep native tabs
only in that boundary's opaque registry and expose a frozen public contract with
ordered snapshots, subscriptions, and select/open-new-tab/close/pin/unpin
actions. A separate `src/app/tab-state.ts` adapter copies only primitive fields
into Svelte-independent reactive state; the #10 frontend renders only a count
diagnostic, leaving the visual tab strip to #11.

Use `gBrowser.openTabs`, not `gBrowser.tabs`, as the authoritative collection.
On `TabOpen`, `TabClose`, `TabSelect`, `TabMove`, `TabPinned`, `TabUnpinned`, or
a relevant `TabAttrModified`, synchronously rebuild the small complete snapshot
and publish only when it changed. IDs derive from native identity and registry
generation, never title, URL, or index. Closing IDs are released as soon as the
tab leaves `openTabs`; window disposal clears everything even when Firefox's
last-tab fast path emits no `TabClose`.

Bound titles to 256 characters and preserve them only as text. Expose an
optional favicon only for bounded Firefox-internal URLs or base64 raster data;
remote, SVG-data, malformed, and unknown image values use the no-favicon
fallback. `open()` accepts no URL and calls `addTrustedTab` only with the
window's `BROWSER_NEW_TAB_URL`. Native `removeTab` retains Firefox's unload and
last-tab decisions.

**Reasoning:** Firefox's `openTabs` already expresses the active logical order
and excludes closing/Firefox View tabs. Full reconciliation after a bounded
event set is easier to verify than composing fragile move/pin/selected-close
event details, while remaining event-driven and eliminating a privileged DOM
poll. A narrow data/action contract prevents Svelte from retaining
system-principal objects and leaves Firefox in control of navigation, unload
prompts, and last-window behavior.

Missing required tab collection/action/new-tab symbols fail before `healthy`.
No polling loop, arbitrary URL action, global debug surface, remote load,
native DOM ownership, compatibility branch, or tab-group abstraction is added.
Source, canary, security, failure, cleanup, and real three-window evidence is in
`docs/research/firefox-153-tabs-bridge.md`.

## ADR-025: Render the first tab strip as an owned accessible composite

**Status:** Accepted for the data/action/accessibility contract; ADR-026
supersedes its horizontal geometry with a vertical left-edge presentation

Render one horizontal `tablist` from the immutable issue #10 snapshot. Each
ordered item has a primary `button[role="tab"]` plus sibling pin and close
buttons inside a presentational wrapper; interactive controls are never nested.
Exactly one primary tab participates in roving `tabindex`. Left/Right follows
computed text direction and wraps, Home/End selects an edge, Enter/Space
selects, and Delete closes. Firefox remains the source of selected state and
tab order. The custom component does not claim or link to a native tab panel,
because doing so would introduce a forbidden frontend dependency on Firefox DOM.

Keep pinned and regular tabs in the same native order. Pinned items use one
fixed compact width, regular items use bounded widths, and the project-owned
strip scrolls horizontally under pressure. Page titles are text with
`dir="auto"`, plaintext bidi isolation, ellipsis, a bounded accessible name,
and an untitled fallback. An allowlisted favicon is assigned only to an image
`src` property over a static fallback; a load error hides the image and removes
its source. No title or favicon enters HTML, CSS interpolation, a dataset, a
log, persistence, or an error.

Use root-level `focusin`/`focusout` delegation instead of one direct focus
listener per tab. Closing chooses the next native-order tab or the previous
one, focuses it after Svelte flush, and performs one 200 ms retry after
Firefox's close animation can move focus. The retry is replaced by every new
action and cleared on unmount, so there is at most one owned timer. Official
unmount/remount instrumentation verifies zero outstanding listeners,
subscriptions, timers, descendants, or reused state.

Pass fresh boundary-local mutable option records into `addTrustedTab` and
`removeTab`; continue freezing every public snapshot and contract. Firefox
153's `addTrustedTab` assigns `options.triggeringPrincipal` before delegating,
so freezing a native-call option record caused the first real new-tab action to
fail. A native-mutation regression fixture now proves those temporary records
remain writable without exposing them across the bridge.

**Reasoning:** The WAI-ARIA tabs and tabs-with-actions patterns provide the
smallest keyboard and semantic model compatible with a browser tab strip,
while sibling actions avoid invalid markup and accidental selection. Plain
root-scoped Svelte CSS and platform controls satisfy layout, forced-colors,
focus, bidi, and overflow requirements without a component dependency or a
native tab override. Native Firefox tabs stay visible and unchanged, so this
issue does not enter the activation or native-hide phase. Sources, rejected
alternatives, security effects, first causal errors, and the complete runtime
matrix are recorded in `docs/research/firefox-153-tab-strip.md`.

## ADR-026: Use one zero-layout frame with four independently owned edge surfaces

**Status:** Accepted and validated on Firefox 153.0.4; default color values
amended by ADR-051 and interaction defaults made user-configurable by ADR-054;
ADR-074 supersedes only the fixed feature composition inside these four roots

Insert one project-owned XHTML frame as an absolute child of `#browser`
immediately before `#tabbrowser-tabbox`. The frame reserves no layout space and
contains ordered top, left, right, and bottom XHTML hosts. Each host owns one
empty mount target, one Svelte root, one accessible region, one trigger, one
state controller, and one deterministic disposer. Generated CSS is a separate
frame child and cannot change edge-host ordering. Any missing target, partial
attachment, mount, CSS, controller, or health failure disposes the complete
frame through the ADR-021 fail-open lifecycle.

Keep reveal policy in the framework-independent `src/app/edge-surfaces.ts`
contract. Pointer, focus, keyboard, popup, and bounded programmatic holds are
explicit; there is one anti-flicker hide timer per edge and no polling. Its
normal in-window default is 300 ms. ADR-054 may rearm that same timer with a
validated profile-local delay, including a distinct 800 ms default after the
pointer leaves the browser window; it does not add another timer. Pointer
reveal is exclusive, while legitimate non-pointer holds may keep multiple
surfaces visible. Side edges own exact corners. Features call the controller
API and must not manipulate visibility classes, attributes, or timers directly.

Expose keyboard access through exact
`Ctrl+Alt+Shift+ArrowUp|Left|Right|Down` commands. A keyboard reveal moves focus
to a named owned control, holds visibility while focus remains, lets `Escape`
dismiss unless a popup has priority, and restores the originating HTML or XUL
control. A bounded focus-transfer guard covers native tab-close animation;
disposal clears it. Future `Ctrl+L` routing remains issue #13.

Suspend all four surfaces during customize mode, DOM fullscreen, and native
window/tab-modal state. Continue in browser fullscreen because the frame tracks
the current `#browser` geometry and never owns OS controls. Observe only the
current source-backed root attributes and `tabDialogShowing`; do not add a
second window manager, continuous DOM scan, or periodic timer.

Use one plain extracted stylesheet rooted at
`#fennevia-shell-frame-host`. Project-owned tokens define surface/tint, text,
border, blur/saturation, radius, elevation, inset/trigger, dimensions, spacing,
density, motion, focus, and selected state. A near-solid base is valid without
backdrop filtering; reduced transparency removes blur, reduced motion removes
translation, and forced colors uses system colors. Top, side, and bottom
geometry differs by function, with shared clearances preventing overlap. No
Tailwind, component library, Shadow DOM, runtime stylesheet fetch, or native
selector is introduced.

The design concepts were independently derived after inspecting only the
license, README, and selected CSS reference files at
[`yutinglia/my-firefox-custom@7a02f60bb23abe9c191c7fd8cd2a7096bb63aee5`](https://github.com/yutinglia/my-firefox-custom/tree/7a02f60bb23abe9c191c7fd8cd2a7096bb63aee5).
No `.uc.js`, handler structure, timer, flag, selector, ID, class, token name,
numeric value, module layout, native-DOM strategy, or loader assumption was
copied or adapted.

**Reasoning:** Firefox 153 makes `#browser` a relative containing block and
keeps `#tabbrowser-tabbox`, browser stacks, dialogs, DevTools, and content under
Firefox ownership. One zero-layout frame is the smallest owned coordination
boundary that can float over content without resizing or reconciling native
children. Independent hosts preserve feature/lifecycle isolation; a shared
controller and token system prevent each feature from inventing conflicting
edge policy. Native UI remains visible and production still stops at
`healthy`, so issue #15 retains sole ownership of native hiding.

ADR-026 supersedes ADR-020's production three-host layout, ADR-022's original
single-root mount shape, and only ADR-025's horizontal presentation. It retains
their namespace, build, bridge, tab-state, accessibility, safety, and cleanup
decisions. Source evidence, rejected alternatives, visual-reference provenance,
security effects, first causal failures, and real validation are in
`docs/research/firefox-153-four-edge-shell.md`.

## ADR-027: Mirror native command state and invoke current `BrowserCommands` for navigation

**Status:** Accepted and validated on Firefox 153.0.4; ADR-074 supersedes only
the requirement that this presentation remain fixed in the bottom root

Create one selected-navigation controller per issue #9 window boundary. Expose
only an immutable ordinary snapshot containing `canGoBack`, `canGoForward`,
`loading`, bounded display URI, and bounded title, plus explicit Back, Forward,
Reload, Stop, Reload-or-Stop, and New Tab actions. A separate application
adapter validates and copies those fields before Svelte renders the issue #31
top surface.

Treat Firefox's retained `Browser:Back`, `Browser:Forward`, `Browser:Reload`,
and `Browser:Stop` command `disabled` attributes as the native enabled/loading
truth. Invoke the current owning window's `BrowserCommands.back`, `forward`,
`reload`, `stop`, and `openTab` methods rather than recreating history,
reload/cache, stop, principal, observer, new-tab, or telemetry policy. Resolve
the selected browser and command again inside every action so a tab switch
cannot target a captured prior browser.

Reconcile state from selected/top-level `addTabsProgressListener` location and
network-state callbacks, `TabSelect`, relevant selected `TabAttrModified`
notifications, and one scoped `MutationObserver` over the five retained command
elements. Ignore background/non-top-level progress and equal snapshots. Pair
every tab listener, progress listener, command observer, application
subscription, and Svelte adapter with deterministic per-window cleanup; use no
polling or process-global browsing state.

Bound title to 256 characters and display URI to 2,048 characters. They may
exist only as text in the owning window's memory and top status output. They do
not enter logs, errors, datasets, persistence, another window, HTML/CSS
interpolation, or network traffic. Current title/URI are convenience status,
not replacement security indicators; Firefox's native Urlbar, identity,
permission, and prompt surfaces remain visible and authoritative.

Every selected-browser, URI, event, progress, observer, command-element, and
`BrowserCommands` dependency is required and independently identified by a
fixed symbol. Missing startup capabilities fail before `healthy`; a later
event, action, or subscriber failure requests ADR-021 fail-open and retains the
native navbar. The top UI consumes ADR-026's existing host, trigger, focus,
keyboard, hide timer, glass tokens, collision rules, environment suspension,
and disposer. It adds no editable address field, menu placeholder, native DOM
ownership, native-hide rule, dependency, mapping, or override.

**Reasoning:** Firefox already synchronizes its visible controls through
command state and centralizes current navigation semantics in
`BrowserCommands`. Consuming those two boundaries produces exact native/custom
agreement while keeping policy and privileged handles out of application UI.
The selected event set covers location, redirects, same-document changes,
error pages, title, loading, command state, and selected-browser handoff without
a continuous DOM poll. Source, canary, failure, cleanup, privacy, and real
normal/second/private-window evidence is recorded in
`docs/research/firefox-153-navigation-controls.md`.

## ADR-028: Use a compact address/status launcher and one centered owned popup

**Status:** Accepted and validated on Firefox 153.0.4

Keep the left edge compact: above the vertical tab list, render one
non-editable launcher containing bounded committed location text plus concise
connection/HTTPS and Enhanced Tracking Protection labels derived from current
Firefox state. Put the sole custom editable address field and fuller versions
of those two status rows in one centered, nonmodal Fennevia popup.

Extend ADR-026's shared frame with one final project-owned XHTML
address-overlay host, target, and Svelte root. The four edge hosts remain in
their established order and retain one controller. The fifth root owns only
the popup; it is hidden and pointer-inert at rest. While popup state has
priority, the shared edge controller suppresses all four surfaces. Mount,
health, unmount/remount, fail-open rollback, and disposal treat all five roots
as one complete per-window shell. No node is mounted into a Firefox popup set
or native container.

Extend ADR-027's one navigation controller instead of creating another native
navigation owner. The public immutable snapshot adds bounded committed address
text and fixed connection/protection enums. The controller reads a committed
native Urlbar value only when `pageproxystate` is valid, otherwise the selected
URI; initial blank/home/private locations remain visually empty. It reconciles
selected top-level location, network, security, content-blocking, tab, and
command events without polling or mirroring an uncommitted native draft.

The popup owns one independent per-window draft, limited to 4,096 characters.
Empty, over-limit, `data:`, `javascript:`, and `vbscript:` input is rejected
before native access. For accepted text, write the current native
`gURLBar.value` and invoke `gURLBar.handleCommand()`. Firefox therefore keeps
URL fixup, ordinary search, principal, load/disposition, observer, and
telemetry behavior. Do not introduce a general `loadURI` helper or pass a URL
to a project action outside this validated path.

Healthy-shell `Ctrl+L` asks the popup subscriber to open, focus, and select.
Cancel the retained `Browser:OpenLocation` event only when that request is
accepted. In inactive, failed, safe-started, unsupported, or disposed state—or
if focus/open fails—the native event continues to Firefox. Selected-tab change
closes/discards the draft; background same-tab navigation cannot overwrite an
active draft; accepted navigation confirmation closes the popup. Escape,
backdrop, and focus-boundary close restore a still-valid prior focus target or
the current selected content browser.

Map only current fixed values from
`gIdentityHandler.getConnectionSecurityInformation()` and current coherent
`gProtectionsHandler`/`ContentBlockingAllowList` state into ordinary enums.
Unknown, transient, or non-handleable state is explicitly `unavailable`.
Compact and detailed labels consume the same mapping. Do not infer HTTPS or
protection from URL text, expose certificate/permission data, or draw a fake
security claim.

Firefox's native Urlbar, identity and protections panels, permissions, page
actions, prompts, and navbar remain attached, visible, and authoritative.
Issue #37 owns a separate reviewed inventory for fuller permissions/page-action
coverage before issue #15 may hide related native UI.

**Reasoning:** The compact launcher preserves space for vertical tabs while a
centered popup provides a focused editing surface and room for honest status
details. Delegating submission and command fallback to the retained Urlbar
keeps unstable policy in Firefox. Fixed source-derived enums give the user the
requested side-level HTTPS/protection awareness without claiming to replace
security-sensitive native panels. One additional owned root is smaller and
safer than moving native DOM, mounting inside Firefox popup infrastructure, or
building a parallel Urlbar provider stack. Source pins, product-reference
provenance, first causal failures, rejected alternatives, privacy review, and
normal/second/private/Browser-Toolbox evidence are recorded in
`docs/research/firefox-153-address-popup.md`.

## ADR-029: Use per-window opaque Places views with bounded lazy bookmark pages

**Status:** Accepted and validated on Firefox 153.0.4. The four-root data,
bounded pages, and nested-list contract remain; root chrome is a native
`select` rather than a `tablist`. The bounded context actions and Library
handoff are source-backed on Firefox 153.0.4 and 154.0; their real-Firefox
interaction rows remain not run.

Create one bookmarks controller inside each ADR-023 window boundary. Firefox's
profile Places database remains shared according to native policy, but every
Fennevia handle registry, observer subscription, selected root, loaded page,
expanded-folder set, focus position, and disposer belongs to one normal or
private browser window. Do not introduce a process-global bookmark mirror or
persist project bookmark UI state.

Load only the fixed `PlacesUtils` and `PlacesUIUtils` module URIs used by the
current Firefox browser frontend. Present the four current
`Bookmarks.userContentRoots` in native order with `getLocalizedTitle()`. For a
loaded branch, fetch its parent once and then fetch no more than 32 child
positions through `Bookmarks.fetch({ parentGuid, index })`. Keep only the
current page for that branch, cap offsets at 1,000,000, visible depth at 8, and
simultaneously expanded folders at 20. Collapse discards all owned descendant
pages. Do not use `fetchTree()`, which is explicitly unimplemented in Firefox
153, or an unbounded recursive query.

Translate only folder, bookmark, and separator type, a title of at most 160
Unicode code points, `hasChildren`, and a context-bound opaque ID into ordinary
immutable state. Keep Places records, GUIDs, URLs, native node-like objects,
services, observers, and windows private. Svelte receives no URL or user-data
identifier and stores none in a DOM attribute. Render title values through text
bindings and use project-owned type glyphs; remote favicon and metadata loading
remain out of scope.

Register one exact `PlacesUtils.observers` listener for bookmark added,
removed, moved, title-changed, and URL-changed events. Reorder is covered by
Firefox's moved notifications. Convert only already-registered affected parent
GUIDs to opaque IDs, include both old and new parents for a move, and refresh
only loaded branches. Coalesce application refreshes by microtask. Collapse an
event batch over 128 records or more than 16 affected parents to one bounded
all-scope refresh signal. Use no timer or continuous polling. Malformed observer
data requests the existing fail-open path; the exact listener/event array is
removed during idempotent disposal.

For opening, resolve the current opaque ID and re-fetch the bookmark at action
time. Reject stale/foreign IDs, folders, separators, and `javascript:`, `data:`,
`vbscript:`, or `place:` schemes before native opening. Convert the current
record with `PlacesUIUtils.promiseNodeLikeFromFetchInfo()` and delegate to
`PlacesUIUtils.openNodeIn()` with `current` or `tab`, the owning window, and its
private kind. Firefox therefore retains URL security checks,
`openTrustedLinkIn()` principal and popup policy, bookmark transition data,
background-tab preference, and private targeting. Ordinary HTTP(S), internal,
file, and other non-blocked schemes remain subject to Firefox's native checks.

Expose one additional fixed `manage()` action that calls the owning window's
`PlacesCommandHook.showPlacesOrganizer("UnfiledBookmarks")`, matching
Firefox's current `Browser:ShowAllBookmarks` command. The native Library owns
window reuse, complete editing, search, import/export, and selection behavior;
no Library window or Places object crosses the bridge.

Render the right surface as a four-root tablist followed by one ordinary nested
list rather than an ARIA tree. Root Left/Right/Home/End behavior and item
Up/Down/Home/End, folder Left/Right, Enter/Space, Ctrl/Command+Enter, middle
click, and explicit new-tab behavior are implemented directly and tested in
Firefox chrome. Separators do not enter roving focus. Stable opaque keys retain
focus through title/URL/reorder updates; removing the focused item selects the
nearest surviving action or the selected root. Loading, empty, paged, stale,
unavailable, and error output remains text-accessible.

Pointer right-click, the Context Menu key, and Shift+F10 on a bookmark row open
a project-owned bounded action menu. Bookmark rows offer current/new-tab open;
folders offer expand/collapse; both expose the fixed native Library handoff.
The menu carries only the existing opaque ID, clamps inside the panel, uses the
shared right-edge popup hold, restores focus on Escape, and cleans up outside
pointer/blur listeners and holds on close or disposal. It deliberately does
not clone Firefox's Places tree context menu or expose edit/delete placeholders.

Consume ADR-026's existing right host, reveal/focus controller, one anti-flicker
timer, corner arbitration, collision bounds, glass tokens, environment
suspension, and disposer. The panel adds no second edge trigger, timer, z-index
system, popup owner, native sidebar mutation, or native-hide selector. Initial
roots and first-page readiness are health-gated, and missing Places/query/open
capability follows ADR-021 fail-open while Firefox's native toolbar, sidebar,
Library, bookmark dialogs, and `Ctrl+D` remain attached and visible.

**Reasoning:** A per-window view aligns native object ownership with the
existing boundary and prevents normal/private UI state leakage, while Firefox
continues to own the shared profile database. Indexed pages bound privileged
work without assuming a small profile. The simpler list pattern gives reliable
keyboard and chrome accessibility without pretending a paged partial tree is a
complete ARIA tree. Native `PlacesUIUtils` opening preserves more Firefox
security and preference policy than a custom `loadURI` shortcut.

The capability reference
`yutinglia/my-firefox-custom@7a02f60bb23abe9c191c7fd8cd2a7096bb63aee5`
was inspected only for the broad goal of compact right-edge bookmark access.
Its repository `LICENSE` states MIT for the author's original work, while the
GitHub API reports `NOASSERTION`; regardless, its source, DOM strategy,
selectors, timers, CSS values, dimensions, icons, drag-and-drop code, and
visual composition were not copied or adapted.
Current source pins, canary review, alternatives, security analysis, first
causal failure, and real normal/second/private-window evidence are recorded in
`docs/research/firefox-153-bookmarks-surface.md`.

## ADR-030: Use per-window Downloads list views and anonymous bounded status

**Status:** Accepted and validated on Firefox 153.0.4

Create one Downloads controller inside each ADR-023 window boundary. A normal
window subscribes to Firefox's `Downloads.PUBLIC` list and a private window to
`Downloads.PRIVATE`. Windows of the same kind continue to observe Firefox's
shared native list according to its current policy, but every Fennevia view,
opaque-handle registry, subscriber set, application adapter, and disposer is
owned independently by one window. Do not introduce a process-global mirror.

Import only the fixed `resource://gre/modules/Downloads.sys.mjs` URI. Require
`Downloads`, `getList()`, the selected list constant, and the returned
`DownloadList.addView()`/`removeView()` pair before health. Register exactly one
view. Consume its synchronous initial replay and added, changed, removed, and
batch callbacks; pair it with exact idempotent removal. There is no polling
fallback, download-triggered edge reveal, timer, or persisted history.

Classify current native fields in Firefox's current `DownloadsCommon` order:
running, succeeded, failed, paused when canceled with partial data, canceled,
then queued. Ignore terminal records present during the initial list replay so
old download history does not appear as new activity. Retain at most three
terminal records first observed by this controller, until native removal or
displacement by newer terminal records. Active, paused, and queued records
remain while Firefox keeps them in the selected list.

Translate only a context-bound opaque ID, fixed state enum, and optional
integer percentage. Expose at most six anonymous item summaries and cap every
state count at 999 with explicit overflow/truncation flags. Native download
objects, source/referrer URLs, target paths, filenames, principals, headers,
cookies, private markers, and per-item byte counts never cross `src/firefox/`,
enter DOM attributes, persistence, or diagnostics.

Aggregate all active known-size transfers by positive total bytes. If every
active transfer reports progress but none has a positive total, average their
reported percentages. If any active transfer lacks progress, expose an
explicit indeterminate state and no percentage. Zero-total records carry no
weight when positive byte totals exist. Clamp and floor the final result to an
integer from zero through 100.

Render the result in ADR-026's existing bottom host as a compact, read-only
Svelte status panel. It uses the shared edge trigger, keyboard/focus reveal,
collision policy, glass tokens, environment suspension, and disposer. The
panel adds no host, trigger, z-index system, feature timer, content padding, or
file action. Determinate progress uses native progressbar semantics;
indeterminate output has no false `aria-valuenow` and no continuous animation.
Updates received while hidden do not alter shared reveal state.

Firefox's native Downloads button/panel, notifications, file picker,
reputation, malware and executable warnings, permission/confirmation flows,
history, and all pause/resume/cancel/retry/open/reveal/delete actions remain
attached, visible, and authoritative. Missing module/list/view capability,
malformed records, subscriber failure, or initial readiness failure follows
ADR-021 fail-open and retains those native paths.

**Reasoning:** Firefox already owns download isolation, lifecycle state,
notifications, safety policy, and management. Its list-view contract provides
the required event stream and paired cleanup without a polling loop. Anonymous
bounded status is enough for the bottom-edge product goal and avoids creating a
second sensitive download manager or exposing filenames and paths merely for
decoration. Per-window view ownership aligns cleanup and failure with the
existing boundary while preserving Firefox's normal/private list semantics.

The capability reference
`yutinglia/my-firefox-custom@7a02f60bb23abe9c191c7fd8cd2a7096bb63aee5`
was inspected only for the broad goal of aggregate bottom-edge progress. Its
GitHub license metadata reports `NOASSERTION`; no controller, polling loop,
observer combination, DOM, selector, class, timer, value, CSS, gradient,
animation, text, or visual composition was copied or adapted. Current source
pins, canary review, privacy analysis, rejected alternatives, and real
normal/second/private/Browser-Toolbox/fail-open evidence are recorded in
`docs/research/firefox-153-downloads-surface.md`.

## ADR-031: Represent fixed Urlbar coverage and retain Firefox's complete native path

**Status:** Accepted and validated on Firefox 153.0.4

Keep ADR-028's left address launcher compact: it continues to show only bounded
committed location plus Firefox-derived connection/HTTPS and Enhanced Tracking
Protection badges. Put richer site information in the existing centered popup,
not in another edge host, toolbar, overlay, or editable field.

Create one `urlbar-coverage` controller inside each ADR-023 window boundary.
Read only owner-set attributes and child presence from the current document
root, `gURLBar`, `identity-permission-box`, `blocked-permissions-container`, and
`page-action-buttons`. Require those owner roots, `MutationObserver`, and
`window.openLocation` before health. One observer watches four roots and is
paired with exact deterministic disconnection; there is no timer, polling
fallback, process-global state, or native-DOM mutation.

Expose only fixed sharing, blocked-permission, and Urlbar-item enums plus
booleans. Dynamic extension actions collapse to one generic presence enum;
unknown native page actions collapse to one generic presence enum. URLs,
origins, principals, certificates, permission records/scopes, extension IDs or
names, action IDs, localized Firefox labels, provider results, browser/window
objects, and native nodes never cross the bridge.

Render connection, protection, and permission cards plus applicable fixed
Firefox-control labels in the centered popup. These labels report current
Firefox-owned availability; they are not replacement commands. Identity,
certificate, trust, protections, permission, translation, bookmark, extension,
and page-action panels and all security-sensitive mutations remain native.

Provide one explicit native handoff. It first closes the project popup without
restoring focus over Firefox, then invokes the owning window's current
`openLocation()`. Firefox owns Urlbar selection, view opening, suggestions,
providers, search one-offs, extension actions, panel routing, prompts, and
commands. Missing capability, observer or subscriber failure, malformed state,
component failure, or handoff failure follows ADR-021 and leaves native chrome
usable.

**Reasoning:** Firefox's Urlbar combines status, prompts, providers, dynamic
extension actions, and security-sensitive panels whose contracts and content
cannot safely be recreated from visual markup. A bounded read-only summary
meets the compact/detailed product split while native handoff preserves complete
behavior and future unknown items. Fixed enums prevent sensitive values and
native handles from entering Svelte, and one event-driven observer aligns
lifecycle and failure with the existing per-window bridge.

Issue #15 may hide the navbar only if the handoff temporarily reveals and
focuses the native Urlbar and every retained panel/prompt remains reachable. A
failure must synchronously retain or restore it. The complete source inventory,
privacy classification, compatibility-canary review, normal/second/private
evidence, HTTP/HTTPS/internal/error/permission/protection matrix, and fail-open
proof are recorded in
`docs/research/firefox-153-urlbar-coverage.md`.

## ADR-032: Activate exact reversible native surfaces with retained native reveal

**Status:** Accepted and validated on Firefox 153.0.4;
Fennevia-initiated host-anchored popup reveal carved by ADR-042;
first-paint pending hide added by ADR-050 without moving this gate;
toolbox-doorhanger reveal clause superseded by ADR-056;
known independent-dialog toolbar reveal superseded by owner-approved ADR-090

After every ADR-021 health and required-capability check succeeds, the fixed
production initializer performs the explicit `healthy -> active` transition.
One per-window `NativeUi.sys.mjs` controller owns an exact Firefox 153 target
inventory, one project-owned five-rule stylesheet, reveal/suspension state,
and deterministic cleanup. No preference or debug switch can activate a
partially healthy production shell.

In horizontal native-tab mode, collapse only
`#TabsToolbar > .toolbar-items`, `#nav-bar`, `#PersonalToolbar`, and the exact
native sidebar container/box/splitters. Keep `#TabsToolbar` itself so Firefox's
current titlebar controls remain. When Firefox sets `tabs-hidden`, retain the
navbar titlebar owner and collapse only its exact direct content children.
Never target `#navigator-toolbox`, `#notifications-toolbar`, titlebar buttons,
popup sets, tabbox/content infrastructure, find UI, prompts, dialogs, or
DevTools.

Every hiding selector requires `data-fennevia-active` and the absence of both
native reveal and suspension markers. Native toolbox pointer/focus, a
toolbox-anchored Firefox doorhanger, an open unsupported native sidebar, or
ADR-031's Urlbar handoff reveals the complete retained native surface. The
Urlbar bridge must request reveal synchronously before `window.openLocation()`.
Returning focus to content and closing native popups releases the reveal after
one short owned delay. ADR-042 carves Fennevia-initiated Trust, permission,
Downloads, Unified Extensions, and application-menu panels whose `anchorNode`
is inside the project frame or whose id is listed by a short-lived NativeUi
handoff token; those panels do not set `data-fennevia-native-ui-revealed`.

Customize mode suspends through Firefox's `aftercustomization` event and hides
the project frame. Native dialogs also suspend. DOM fullscreen suspends project
hiding while Firefox's own fullscreen stylesheet remains authoritative, so
project code cannot reveal chrome against the page fullscreen policy. Browser
fullscreen retains active mode and Firefox's native autohide behavior.
Unsupported popup/taskbar/AI/hidden-toolbar windows fail open before activation.

Require exact native nodes, namespaces, direct parents, three current titlebar
control groups, style identity/text/parent, and exactly five parsed rules.
Style or stable target corruption first applies fail-open suspension and then
requests ADR-021 per-window disposal. Structural checks are coalesced to the
next event-loop turn so Firefox window teardown can dispose without a false
runtime failure; style mutation remains immediate. Clearing active alone
restores native layout without Svelte, restart, or stylesheet reload.

**Reasoning:** The broad toolbox owns irreplaceable notifications, platform
controls, and mode-specific layout. Exact reversible descendants achieve the
content-first resting state while preserving Firefox ownership and one complete
native access path for unknown extension, security, and future controls. A
single privileged controller concentrates unsupported dependencies and makes
version drift fail visible instead of leaving a half-hidden browser.

ADR-032 activates the production caller that ADR-021 intentionally withheld;
it does not weaken ADR-021's transition or recovery requirements. It fulfills
ADR-031's native-handoff precondition and supersedes only older statements that
package `0.10.0-dev` stops at healthy or contains no native-hide selector. The
source inventory, rejected alternatives, provenance, and real
normal/second/private/customize/fullscreen/Browser-Toolbox/fail-open evidence
are in `docs/research/firefox-153-content-only-activation.md`.

## ADR-033: Repair only a completely absent ownership side from exact surviving proof

**Status:** Accepted and validated in PowerShell 7 and Windows PowerShell 5.1

Keep the byte-identical dual-root ownership pair as the normal invariant. When
exactly one valid side survives a Firefox replacement or interrupted external
operation, expose a separate `Repair` action instead of weakening `Update` or
silently copying metadata. Every ordinary action continues to reject an
incomplete pair.

Repair is permitted only for the marker-owned development profile, one valid
survivor whose own-scope files still match, and a supplied package that
regenerates the complete survivor content byte-for-byte. The missing side's
metadata directory, owned file set, alternate enabled/disabled preference, and
profile package must be wholly absent. Any partial residue, foreign AutoConfig,
source mismatch, unexplained directory requirement, modified survivor, or both-
absent state fails before mutation. A successful plan creates only missing-side
paths and the original ownership bytes through the existing reviewed dual-root
transaction, plan digest, failure rollback, and residue cleanup.

**Reasoning:** A stock Firefox update may replace program files while leaving
the marker-owned profile package intact. Requiring a clean reinstall would lose
useful exact proof, while accepting a one-sided manifest as general authority
would let stale or planted metadata adopt files. The narrow reconstruction
preserves fail-closed ownership and provides a reproducible recovery path. The
complete operator contract and failure codes are in `docs/installation.md`.

## ADR-034: Collect only aggregate Firefox resource evidence in the test harness

**Status:** Accepted for test-only Firefox 153.0.4 and 154.0 evidence

The real-Firefox harness may call the privileged, unsupported
`ChromeUtils.requestProcInfo()` only in the explicit `--performance-baseline`
mode and its hard-disabled `--performance-stock-baseline` diagnostic control.
The collector immediately reduces the parent and child process records to
numeric process count, committed memory bytes, CPU time nanoseconds, and CPU
cycles. It never serializes or returns process IDs, origins, windows, document
URIs/titles, threads, utility actors, or native records. Production runtime and
Svelte code do not import or call this API.

The baseline separately records harness-observed spawn-to-active time, a five-
second hidden-surface idle delta, four-edge reveal p50/p95/max, and memory/CPU
before and after five complete normal-window lifecycle cycles. Results are local
diagnostic evidence with repeatable investigation thresholds, not a synthetic
CI score or telemetry sink. The hard-disabled control reuses the same
five-second aggregate collector, requires the marker-owned disabled
installation state, and first proves zero Fennevia records and project hosts;
it does not treat an installed but disabled package as an uninstalled Firefox
target.

**Reasoning:** Firefox 153's pinned
`dom/chrome-webidl/ChromeUtils.webidl` defines process memory in bytes and CPU
time in nanoseconds, but the same dictionaries can contain browsing-derived
origins and window URI/title data. Immediate fixed-field aggregation detects
obvious regressions without expanding Fennevia's runtime data surface or shared
logs. The method and thresholds are in `docs/firefox-update-workflow.md`.

## ADR-035: Rehearse SessionStore persistence only with fixed test-owned state

**Status:** Accepted for test-only Firefox 153.0.4 evidence

Fennevia does not add a production session store, workspace schema, or restore
hook. The explicit `--session-restore` harness mode may use Firefox's test-only
`SessionStore.setBrowserState()` entry point to create four fixed local data-URL
tabs, then must cross the real persistence boundary through a normal Firefox
shutdown. A later process verifies native tab order, selected and pinned state,
and the exact lazy pending set before any pending tab is selected. The frontend
must report the same fixed tab identities through its ordinary tabs bridge.

The rehearsal is a four-phase transaction: prepare, verify, fail-open, and
cleanup. A profile-local marker stores only a schema version and the prior
user-value state of seven fixed SessionStore preferences. An existing marker
blocks a new prepare run. Failure injection removes exactly the installed
frontend bundle after validating its package hash, verifies that the restored
native session remains usable, and restores the exact bytes in `finally`.
Cleanup replaces the fixture with one `about:blank` tab, restores each prior
preference state, performs another normal shutdown, and removes the marker only
after that process exits.

Shared evidence is restricted to fixed fixture IDs, enums, booleans, and
counts. It must never contain a URL, title, query, raw SessionStore object,
profile/program path, native tab/browser object, or private-window state.

**Reasoning:** Re-mounting the shell in one process proves lifecycle behavior
but not Firefox's disk-backed session boundary or lazy restore semantics. A
fixed, marker-owned rehearsal exercises the stock implementation without
creating production persistence, force-loading pending tabs, or exposing real
browsing state. Source pins, interruption recovery, and real Windows evidence
are recorded in
`docs/research/firefox-153-session-restore-rehearsal.md`.

## ADR-036: Publish exact prerelease trees and opt in to registered-profile installation

**Status:** Accepted for Fennevia 0.10.0-beta.1 on Windows x64; the exact
Firefox version/BuildID install gate is superseded by ADR-048

Use `package.json` as the canonical release version and accept only stable
`MAJOR.MINOR.PATCH` or numbered `alpha`, `beta`, and `rc` prereleases. The exact
annotated tag is `v<VERSION>` and must resolve to the complete source commit
recorded in the release. A release consists of one
`fennevia-<VERSION>-windows.zip` plus its `.sha256` file; ordinary installation
does not require Node.js or npm.

Stage only the 14 manifest-owned install bytes, package manifest, installer,
release validator, privileged-artifact scanner, verification wrapper,
installation guide, MPL-2.0 license, and third-party notices. Generate a strict
`RELEASE-MANIFEST.json` with source/tag/archive identity, package-manifest hash,
platform, exact Firefox compatibility records, known limitations, and every
other tree file's size and SHA-256. The manifest excludes itself to avoid a
recursive hash. Reject any extra/missing/changed/reparse/credential-like file
and high-confidence secret or local-machine-path content.

Create ZIP entries in fixed sorted order beneath one versioned root, with no
explicit directory entries, no compression, and the fixed 1980-01-01 ZIP
timestamp. A clean-tree preflight installs exact dependencies without lifecycle
scripts, runs the complete repository verification, stages twice, compares
manifest and ZIP bytes, verifies the checksum, and validates a Unicode/space
extraction. Publication is tag-only or an explicitly authorized manual run. It
reruns preflight, creates a draft with exactly the ZIP and checksum, compares
GitHub's reported SHA-256 digests before making the draft public, then
downloads and compares both assets. Failed drafts are inspected and explicitly
deleted rather than reused; changed public bytes require a new version/tag.

Keep Development as the installer's default profile mode. Add explicit
Registered mode that validates only the operator-supplied profile against
Firefox's registration files; it never chooses a profile. Existing valid
ownership remains sufficient for cleanup and one-sided repair if registration
is later lost. When a release manifest is present, Install, Update, Repair, and
Enable require an exact Firefox version and BuildID allowlist match. Enable also
requires ownership's exact package-manifest hash. Disable and Uninstall remain
available without release compatibility so an unsupported Firefox update
cannot trap privileged startup code in place. ADR-048 later replaces that
exact version/BuildID match with a Firefox 153+ major-version gate plus an
explicit untested-version warning.

If exactly one valid ownership record survives and its peer metadata is wholly
absent, Uninstall may use that survivor without the old package. It verifies all
still-present ownership-listed files across both scopes, rejects changed files
or path conflicts, removes only proven bytes and the surviving manifest, and
removes only recorded empty directories. This narrowly supersedes ADR-033's
complete-pair requirement for deletion; one-sided install, update, disable, and
enable remain prohibited, while Repair still requires byte-identical source.

**Reasoning:** The installed code executes with system principal, spans Firefox
program/profile roots, and depends on unsupported internals. A loose source ZIP
or default-profile heuristic would make provenance, compatibility, and recovery
ambiguous. One reproducible tree, explicit target mode, exact upstream build,
and verify-before-publish draft provide a narrow first distribution boundary
without inventing an updater or trusting mutable assets.

This decision extends ADR-033: Development-mode one-sided repair still requires
the marker, while Registered mode may use exact registration or its valid
surviving ownership proof; both modes may use that proof for the narrow
one-sided Uninstall above. It does not claim stable/daily-driver support,
Linux/macOS compatibility, ESR/Beta/Nightly compatibility, signing,
attestations, an SBOM, automatic update, or an independent security audit.
Implementation and validation evidence are recorded in
`docs/research/fennevia-release-packaging.md`.

## ADR-037: Delegate complete browser details to fixed Firefox-owned handoffs

**Status:** Accepted for the Firefox 153.0.4 Windows prerelease boundary;
top-row address cluster and native caption island superseded by ADR-038;
popup-action toolbar reveal superseded by ADR-042; the widget/identity
enumeration prohibition partially superseded by ADR-044; the fixed
browser-tools contract is extended by ADR-057; separate visible
site-information and protections controls are superseded by ADR-059; native
window-drag pointer-release behavior is superseded by ADR-065; ADR-074
supersedes the remaining fixed top-row placement clauses

Render the top edge as one project-owned, non-wrapping toolbar row. Expose only
nine fixed browser-tool availability booleans and nine fixed actions through a
new per-window `src/firefox/` controller: site information, protections, site
permissions, native Downloads, Unified Extensions, application menu, Settings,
native customization mode, and complete original-toolbar access. Re-resolve
every Firefox owner at action time. ADR-042 supersedes toolbar reveal before
popup-opening actions; Settings, customization, and complete original-toolbar
access still use their previous owners. The dedicated original-toolbar top-row
button was later removed by owner request; the action remains in the bridge.
The dedicated Downloads and native-customize top-row buttons were later
removed by owner request: Downloads is available as the placeable Fennevia
`show-downloads` widget, the customize action remains in the bridge, and the
application menu plus fail-open remain the native-chrome access paths.

Keep the requested 7px browser-content frame as a fixed decorative gutter, not
surface-dependent collision clearance. Edge panels remain overlays: they meet
that gutter without a dead pointer gap, top owns both top corners, side rails
own the remaining side corners, and bottom yields to both rails.

For Firefox 153's enabled Trust Panel, site-information and protection entries
call `gTrustPanelHandler.showPopup()` when that owner exists; collapsed-navbar
`checkVisibility()` is not the feature-gate. ADR-042 then re-anchors the
Firefox-owned panel to the clicked project host without revealing native
chrome. ADR-059 later presents those two retained bridge actions as one Trust
control because both enter that same current panel on Firefox 153/154;
the fixed actions remain independently available for fallback and tests.
Permission uses `gPermissionPanel.setAnchor`; Downloads initializes
then opens `#downloadsPanel` on the host; extensions and the application menu
toggle or ensure-ready then `moveToAnchor`/`openPopup`. Settings and
customization still invoke the current window owners. The complete-toolbar
action still reveals the navbar and focuses a retained native navigation
control. Never enumerate or clone arbitrary `CustomizableUI` widgets,
extension identities, icons, commands, or panel contents. (Partially
superseded: ADR-044, with explicit owner approval, allows read-only nav-bar
placement enumeration and in-memory rendering of extension name, icon, and
badge; ADR-045 additionally allows full widget-inventory enumeration, bounded
adoption writes, and layout/style preference persistence; panel contents,
commands, and the remaining logging prohibitions stay in force.)

Keep Firefox's existing minimize, maximize/restore, and close nodes in place
for fail-open recovery. The compact native caption island from this decision is
superseded by ADR-038. Empty project panel space may use Firefox's
`-moz-window-dragging: drag`; every interactive or focusable descendant is an
explicit no-drag region. On Windows, Firefox dispatches the chrome-only
`draggableregionleftmousedown` event before entering its native move loop and a
synthesized mouse-up after that loop exits. The shared edge controller uses
that window-level lifetime to release every pointer hold and reject cross-edge
pointer reveal during the drag; keyboard, focus, and popup holds remain
authoritative. ADR-065 supersedes only the release-every-pointer-hold clause:
the dragged source edge now remains held until a real post-drag pointer exit.

Project hosts and structural frontend nodes remain XHTML. Project-authored
inline glyphs may use the SVG namespace only inside an explicit
`svg[data-fennevia-icon]` subtree; health and Browser Toolbox ownership checks
reject every other project namespace. No external asset or runtime endpoint is
added.

**Reasoning:** Firefox already owns complete, current, security-sensitive
identity, HTTPS-only, tracking, permission, extension, download, menu,
customization, and platform-window behavior. A fixed action boundary preserves
that fidelity and native recovery without exporting browsing data or creating
an unstable generic toolbar SDK. The original-toolbar handoff retains access to
pinned extension widgets and unmodeled controls while responsive disclosure
keeps the custom row single-line. A future project-owned identity/protection UI
requires a separate decision with complete data/action, privacy, accessibility,
and parity evidence; the current bounded labels are summaries only. Source pins,
reference provenance, and the manual-test boundary are recorded in
`docs/research/firefox-153-single-line-toolbar-handoffs.md`.

## ADR-038: Project-owned window controls with retained native caption nodes

**Status:** Accepted as an explicit owner exception on the Firefox 153.0.4
Windows prerelease boundary; ADR-074 supersedes only the fixed top-right
placement while retaining these commands and native-caption recovery

Replace the ADR-037 native caption island with project-owned minimize,
maximize/restore, and close buttons on the right side of the custom top row.
The owner approved this exception because the native caption copies are
difficult to style and position independently of Firefox toolbar geometry.

Native `.titlebar-buttonbox-container` groups remain in `browser.xhtml`. Active
rest CSS collapses every copy; Fennevia never deletes, reparents, or clicks
those nodes. Custom buttons call `window.minimize()`, `window.maximize()` /
`window.restore()`, and `document.getElementById("cmd_closeWindow").doCommand()`
through `src/firefox/window-controls.ts`. The top-row address launcher is
removed; address entry remains on the left launcher and centered popup.

**Reasoning:** Window commands stay Firefox-owned while the visible controls can
follow the same glass/token contract as the rest of the top row. Fail-open still
reveals the original caption buttons. This exception does not authorize cloning
other native security, permission, or toolbar widgets.

## ADR-039: Rapid-development CI gate and owner-approved rule updates

**Status:** Accepted. ADR-100 supersedes the local check and prerelease
requirements. The Windows CI merge gate and safety rules still apply.

While Fennevia is under rapid development, ordinary implementation,
documentation, and review work is complete when CI passes. The full
real-Firefox, edge-surface, native-UI, installer, and recovery matrices remain
the release contract and are required before a tagged publication.

Safety, privacy, fail-open, and native-UI ownership rules remain in force by
default. They may be updated or relaxed only with explicit project-owner
approval, recorded in the current normative documents in the same change.
Agents and contributors must not bypass those rules for speed, convenience, or
an unapproved issue comment.

**Reasoning:** The complete matrices are expensive relative to iteration speed.
CI already covers formatting, lint, typecheck, unit tests with coverage
floors, static PowerShell gates, dependency audit, deterministic builds, and
production-artifact scanning. Deferring the mass matrices to release keeps the shipped package
proven without blocking every development change. Owner approval is required
for safety-rule changes so speed cannot silently erode the privileged-code
baseline.

**Dated exception, 2026-10-01:** The project owner explicitly approved
`0.19.0-beta.1` publication after successful CI while the remaining
manual/hardware matrix rows remain `not run`. The scope is assistive technology,
high-DPI/system colors, device/account/extension coverage, GUI/UAC, and physical
cross-application pointer scenarios, as itemized in
`docs/research/firefox-157-0.19.0-beta.1-release-validation.md`. This applies only
to this Windows stable prerelease. Automated release verification still gates
publication; no safety, privacy, fail-open, native-UI ownership, or future
release requirement is relaxed, and unrun checks are not recorded as passing.

**Dated exception, 2026-11-09:** After reviewing the `0.20.0-beta.1` candidate,
passing CI/CodeQL, Firefox 159 automation, independent identical package builds
and extracted-package recovery, the owner explicitly answered
“核准本次例外並發布”. Publication may proceed after final CI with the remaining
manual/hardware/UAC, clean-machine/network-capture, physical interruption/ACL,
accessibility/DPI/input and real-account/extension/permission/early-network
matrices in `docs/research/firefox-159-0.20.0-beta.1-release-validation.md` still
marked `not run`. This is a separate exception for that release only. Product
safety, privacy, fail-open, native-UI ownership and Windows stable scope remain
unchanged; automated verification and exact-tag publication checks still apply.

## ADR-040: Use a PowerShell console for release and development install

**Status:** Accepted for issue #57; the "not a graphical installer" clause and
the unconditional "not a self-elevating helper" clause are partially superseded
by ADR-049

Add `scripts/fennevia.ps1` as the interactive Windows console for release
installation and development-environment setup. ADR-049 makes `FenneviaSetup.exe`
the recommended release entry; the console remains the development entry and
the advanced/scripted host. The console is
presentation only: it discovers local Firefox programs, lists registered
profile **names**, shows redacted plans, and confirms. Every mutation still
calls `Invoke-FenneviaPackageAction` or the development-profile helpers. The
existing `fennevia-package.ps1` and `firefox-dev.ps1` commands remain the
non-interactive API.

A `RELEASE-MANIFEST.json` tree exposes only registered-mode package actions.
A source tree exposes development setup, update, launch, recovery, and
teardown. The source-tree console never offers to install the working tree
into a daily-use registered profile. The release ZIP ships the console
scripts and does not ship `FirefoxDevProfile.psm1`.

The documented Firefox program-copy procedure becomes
`New-` / `Test-` / `Remove-FenneviaFirefoxProgramCopy` for the fixed
`%LOCALAPPDATA%\fennevia\program-spikes\firefox-stable-copy` target. Copy and
delete require the `.fennevia-program-spike.json` marker, the managed prefix,
and a no-reparse tree. Unmarked or out-of-prefix directories are refused.

Interactive profile picking may show `profiles.ini` `Name` values locally. It
must not preselect Firefox's default profile, and a default selection requires
a second confirmation. Copyable output and installer status lines keep
`<FIREFOX_PROGRAM>` and `<FENNEVIA_PROFILE>`. Redirected or non-interactive
hosts fail closed.

This is not an updater. No npm TUI dependency is added. The interactive host is
a Fennevia-owned native TUI in `scripts/lib/FenneviaTui.psm1`: alternate screen,
dirty in-place redraw, VT SGR mouse (hover highlight, click to select, wheel), a
log pane in the same frame, and a numbered fallback when stdin or stdout is
redirected. Tests inject a Reader and do not require a real console. ADR-049
adds a separate release-only WinForms wizard that still calls this console's
confirmation helpers and `Invoke-FenneviaPackageAction`.

The TUI interaction model follows the author's profile picker in
`yutinglia/powershell-profile` `profile.d/00-tui.ps1` at commit
`e93dd79180468dec079d6340b21e499f6546f667` as a design reference. That
profile is not a runtime dependency, is not shipped in the release ZIP, and
is not copied into this repository. The Fennevia module is independently
authored for Windows PowerShell 5.1 and PowerShell 7, keeps a persistent
installer session, and still redacts absolute paths.

**Reasoning:** The current CLI is safe but requires memorizing profile mode,
absolute paths, and a long program-copy snippet. A local console can remove
that friction without changing ownership, transaction, or deletion contracts.
Listing profile names is a local interactive exception to "no profile
enumeration in normal output"; it is not automatic target selection.

## ADR-041: Complete left-edge tab strip native parity through Firefox-owned menu handoff

**Status:** Accepted for issue #60; lazy-menu translation and popup handoff are
source-backed on Firefox 153.0.4 and 154.0, with the real interaction rows not
run

Keep the #10/#11 flat vertical tab list as the only left-edge tab model. Extend
its ordinary snapshot with optional audio, attention, picture-in-picture, and
container `{ color, label }` fields. Add `move`, `toggleMute`, and
`openContextMenu({ screenX, screenY })`. Open Firefox `#tabContextMenu` with the
native `<tab>` as `triggerNode`, then `moveTo` the cursor. Hold the left edge
through the existing #31 `setPopupHeld("left")` path while that popup is open.
Before opening, call the required synchronous
`gBrowser.translateTabContextMenu()` owner so its lazy Fluent resource and
every `data-lazy-l10n-id` are activated even though the event did not pass
through the collapsed native tab container. Acquire the existing NativeUi
`tabContextMenu` popup-handoff token before `openPopup` so the native-tab anchor
does not reveal original chrome. Release that token on open failure,
`popuphidden`, or bridge disposal.

HTML5 drag keeps the existing opaque tab ID and pinned-partition move action.
Use the current project tab button as `setDragImage()` and render one
calculated before/after insertion marker for the accepted move index. Drag
leave clears the marker while preserving the active drag for re-entry;
invalid/mismatched payload, drop, drag end, and disposal clear the marker and
existing left pointer hold. The existing Ctrl+Shift+Arrow reorder path remains
the keyboard equivalent.

ADR-062 supersedes only the current-button drag image and marker-only visual
presentation in the preceding paragraph. This decision's opaque payload,
pinned-partition action, terminal cleanup, keyboard path, bridge ownership, and
non-goals remain in force.

Do not reimplement Duplicate, Close others, Send tab, Reopen in container, or
Undo close in Svelte. Do not put native tab, menu, identity, or principal
objects in stores, datasets, or diagnostics. Do not expose `userContextId`.
Treat `ContextualIdentityService.getPublicIdentityFromId` as optional: missing
service, private windows, or unknown colors omit container fields and do not
fail the window. Tab groups, split view, workspaces, thumbnails, and
`resource://usercontext-content/` icons remain out of scope. Multi-select is
specified by ADR-071.

**Reasoning:** `TabContextMenu.updateContextMenu` only accepts
`triggerNode.tab`, `triggerNode.closest("tab")`, or `selectedTab`. A Svelte
button as trigger would act on the selected tab, not a background tab.
`gBrowser.moveTabTo` already clamps the pinned partition. Container names are
user-derived text like titles: show them, never log them. Color names are a
closed Firefox enum mapped to CSS tokens. Live `openPopup`+`moveTo` proof
against a collapsed native tab strip was not run on this change; the
source-selected sequence is recorded in
`docs/research/firefox-153-tab-strip-parity.md` and the blank-label/handoff
correction in
`docs/research/firefox-153-154-panel-context-actions.md`, with a bridge-owned
`.tab` trigger node as the fallback if positioning fails on the supported
build.

## ADR-042: Anchor Firefox-owned panels beside Fennevia buttons without revealing native chrome

**Status:** Accepted for the Firefox 153.0.4 Windows prerelease boundary; the
six-action placement contract is extended by ADR-057's seventh translation
action

Keep Firefox as the sole owner of Trust, identity, protections, permission,
Downloads, Unified Extensions, and application-menu panel contents. For the
six popup-opening browser-tool actions, stop revealing the original navbar and
stop focusing native toolbox anchors. Pass the clicked project-owned XHTML
host into `src/firefox/browser-tools.ts`, initialize or open the current
Firefox owner, then `openPopup`/`moveToAnchor` that host.

Site permissions use Firefox 153's public `gPermissionPanel.setAnchor`. Trust
and protections call `gTrustPanelHandler.showPopup()` when that owner exists
and do not treat Fennevia's collapsed navbar `checkVisibility()` as a Trust
feature-gate. Downloads call `DownloadsPanel.initialize()` then open
`#downloadsPanel` on the host, because `DownloadsButton.getAnchor()` returns
null while the navbar is collapsed. Application menu uses `PanelUI.ensureReady`
then `#appMenu-popup` using Firefox's `bottomcenter topright` placement through
`PanelMultiView.openPopup` (so `#showMainView` fills `openViews` before
`popupshown`). Before any of the seven Fennevia popup actions open, one shared
resolver selects Top-down, Bottom-up, Left-right, or Right-left plus start/end
alignment from the host's half of the owning client area. That final position
is passed directly to the Firefox owner. Trust's `PanelMultiView.openPopup`
call is temporarily routed to the same host/position, as Translation already
is, then restored. `popupshown` does no movement when `anchorNode` is already
the requested host. Only an owner-rejected/replaced anchor uses measured
post-open placement: it flips when only the opposite side fits, otherwise
chooses the side with more client-space and remains adjacent even if the panel
overflows the client window. Missing geometry uses a shared directional
`moveToAnchor` fallback. If HTML anchoring fails, the
same `PanelMultiView.openPopup` call routes `panel.openPopup` to
`openPopupAtScreenRect` for the duration of the open, then restores Firefox's
method. Do not open a `panelmultiview` panel with a raw `openPopupAtScreenRect`;
Firefox 153 throws `panelView is undefined` on `isOpenIn`. Failed opens
that fire `popuphidden` without showing the panel keep the NativeUi token. If
that still leaves the panel closed, `PanelUI.show()` runs with the NativeUi
handoff token already set and receives the same adaptive placement on
`popupshown`. Unified Extensions
awaits `gUnifiedExtensions.togglePanel()` so the lazy view can initialize, but while
that call runs the bridge no-ops `PanelMultiView.openPopup` for
`#unified-extensions-panel`. `togglePanel` fire-and-forgets an open on
`#unified-extensions-button`; that in-flight native-button popup races a second
host-anchored open and `popuphide`s the panel before `popupshown`. After restore, the
bridge opens the panel on the project host. The top-row Extensions control uses
`mousedown` like the native button; keyboard still uses `click`.

`NativeUi.sys.mjs` ignores toolbox reveal for a short-lived panel-id handoff
token and for popups whose `anchorNode` is inside the Fennevia frame.
ADR-056 supersedes the toolbox-doorhanger reveal clause with a general
project-proxy anchor while preserving Firefox ownership and fail-open. Settings,
customization, original-toolbar access, and native Urlbar handoff are unchanged.
Do not reparent native anchors or clone panel contents.

Hold the matching top or left edge with the existing `#31` `setPopupHeld` path
while a Fennevia-initiated panel is open. Keep the centered address overlay
open when the host is one of its detail cards. `popuphidden` releases the hold,
clears `setAnchor`, and drops the NativeUi token. Disposal hides any still-open
handoff panel.

**Reasoning:** Revealing the complete navbar made the original chrome appear
and left panels at collapsed native-button geometry. ADR-041 already proved
that Firefox can own popup contents while Fennevia supplies only screen
placement. A project-owned host as the visual anchor keeps security-sensitive
UI native without a second chrome. Live Browser Toolbox placement against a
collapsed navbar is recorded as `not run`; the source-selected sequence is in
`docs/research/firefox-153-native-popup-anchoring.md`.

## ADR-043: Decorative gutter progress lights without a second surface

**Status:** Accepted for the Firefox 153.0.4 Windows prerelease boundary

Keep ADR-026's hidden-at-rest four-edge contract and ADR-030's anonymous
Downloads panel. Add two project-owned decorative strips inside the existing
Fennevia frame, in the 7px content gutter that ADR-037 already reserves:

- top: selected-tab loading, from the existing navigation `loading` boolean;
- bottom: active download aggregate, from the existing Downloads snapshot.

The strips are `pointer-events: none`, `aria-hidden`, 2px thick, and do not
create a host, edge trigger, reveal timer, z-index system, collision rule, or
content margin. Accessible loading remains Reload/Stop and tab busy state;
accessible download status remains the bottom panel and its keyboard path.
Filenames, URLs, titles, and byte counts never enter the lights.

Loading is an activity light, not a percent bar. Firefox 153 desktop chrome
itself uses selected-tab `busy` plus `Browser:Stop`, not `onProgressChange`
width. `nsIWebProgressListener` replaces unknown or overflowing totals with
`-1`, and `nsBrowserStatusFilter` throttles, drops `cur > max`, and truncates
64-bit progress to 32-bit. Fake timeout fills (the old SPA 3s/8s complete)
hide while a page is still loading. Fennevia therefore keys the top light off
the existing Stop-enabled `loading` boolean and paints a full-width pulse.
Downloads reuse determinate `aggregatePercent` from the list-view aggregate, or
the same pulse when size is unknown. Updates may paint while the matching edge
panel stays hidden and must not change reveal, holds, or collision.

`yutinglia/my-firefox-custom@7a02f60bb23abe9c191c7fd8cd2a7096bb63aee5` was
consulted only for the capability of a top load indicator and a bottom download
indicator. No `.uc.js` implementation, selector, ID, class, timer, numeric
value, native-DOM insertion, filename text, expandable hover bar, cyan/lime
gradient, hue-rotate shimmer, or `browserStack` mutation was copied or adapted.
The gutter overlay, glass/focus tokens, 2px thickness, Stop/list-view sources,
and activity pulse were independently selected for Fennevia.

**Reasoning:** A thin overlay in an already-reserved gutter gives rest-state
progress without revealing chrome or stealing pointer hits from the default
12px #31 triggers. Reusing current bridges avoids a second progress listener,
polling, or a filename-bearing download widget. Live Firefox load/download light
painting is recorded as `not run`; mapping, rejected alternatives, health, and
generated-artifact checks are in
`docs/research/firefox-153-gutter-progress-lights.md`.

## ADR-044: Read-only nav-bar widget mirror rendered with project components

**Status:** Accepted for the Firefox 153.0.4 Windows prerelease boundary, with
explicit project-owner approval for the bounded ADR-037 privacy relaxation;
the mirror-as-sole-model is deprecated and partially superseded by ADR-045 —
the nav-bar mirror remains only as the default top-zone layout until the user
customizes, and "native customize mode is the only editor" no longer holds;
the curated-glyph-only built-in icon clause is superseded by ADR-046

Mirror Firefox's own `CustomizableUI` nav-bar placement list as a read-only
data source and render it in the Fennevia top row with project-owned glass
buttons: WebExtension action buttons (real `moz-extension://` icon, badge
text/colors, extension name as label/tooltip), user-pinned built-in buttons
(curated `ShellIcon` tokens as fallback; native `chrome://` / `resource://`
icons per ADR-046), and
special placements (spring, spacer, separator) as gaps. Placements already
represented by fixed Fennevia controls (back/forward, urlbar-container,
search-container, Unified Extensions, application menu,
personal-bookmarks, and similar) stay on a fixed
skip list. `downloads-button` also remains skipped so the default nav-bar
mirror does not reintroduce it; users place the Fennevia `show-downloads`
widget instead. Until the user customizes in Fennevia, this list remains the default
top-zone layout. `CustomizableUI` listeners plus a bounded attribute
`MutationObserver` republish an immutable revision snapshot after customize
exit, pin/unpin, install/removal, badge, and icon changes.

The per-window `src/firefox/toolbar-widgets.ts` controller keeps widget ids and
native nodes in a privileged opaque-handle registry; the frontend receives only
`{ handle, kind, label, tooltip, iconUrl, badge, icon, disabled, parts }` with
validated bounds (bounded `moz-extension://`, `chrome://`, and `resource://`
icon URLs per ADR-046, rgba-only badge colors, fixed icon tokens, bounded text,
and at most eight built-in compound parts). Every part has its own opaque
handle, label, tooltip, icon presentation, disabled state, and an optional
`valueText` that must equal its already-bounded label; no child id crosses the
bridge. The Zoom reset part uses that value text to show Firefox's current
localized percentage while retaining reset as the button action.

Activation passes the clicked project host and transient trigger event back
through the handle. Widgets with a `viewId` open through
`PanelUI.showSubView(viewId, host, event)` (the transient
`customizationui-widget-panel` anchors on the host directly). Static delegated
Firefox widgets retain their exact owner: Account uses
`gSync.toggleAccountPanel`, Library uses its native subview, and All Tabs uses
`gTabsPanel.showAllTabsPanel` with a temporary visible project anchor. Native
`type="menu"` widgets open their existing `menupopup` through
`XULPopupElement.openPopup`; Zoom, Edit, and Profiler retain grouped placement
while exposing their independently actionable native children. The existing
bounded attribute observer republishes Zoom's visible reset percentage when
Firefox changes that child's `label`. Remaining simple widgets dispatch the
native node command and re-anchor any panel that appears with
`moveToAnchor(host)`. Panel holds, toggle-close, popup release,
temporary owner substitution, and disposal reuse the ADR-042 deterministic
per-window pattern.

This owner-approved decision partially supersedes ADR-037's prohibition:
read-only nav-bar placement enumeration and extension identity (name, icon,
badge) may enter frontend memory for rendering only. Logging, persistence,
diagnostics, CSS custom properties on shared roots, and root datasets must not
carry widget identity; diagnostics stay at widget counts and fixed codes. The
feature is an optional capability: a missing `CustomizableUI` or `PanelUI`
leaves the zone hidden, never joins activation health requirements, and keeps
fixed handoffs and fail-open recovery untouched. Panel-content cloning and
overflow-panel mirroring remain out of scope. Bounded CustomizableUI writes and
project-owned layout editing are recorded in ADR-045.

**Reasoning:** Firefox already maintains the user's customized nav-bar layout,
extension action state, and popup ownership; mirroring that list read-only
avoids inventing a second widget system while restoring pinned-extension access
that the collapsed navbar removed. Curated icon tokens keep widget ids
privileged-side as a fallback, and the ADR-042 host-anchoring path keeps
extension popup contents Firefox-owned. ADR-046 amends the built-in icon
rendering path. Live Firefox mirroring and popup anchoring are recorded
per-row in `docs/testing-and-recovery.md`; original mirror source pins are in
`docs/research/firefox-153-toolbar-widget-mirror.md`, and the 153/154 activation
correction is in
`docs/research/firefox-153-154-toolbar-widget-activation.md`.

## ADR-045: Fennevia-owned customize mode with four-panel widget zones and bounded style tokens

**Status:** Accepted for the Firefox 153.0.4 Windows prerelease boundary, with
explicit project-owner approval (2026-08-18, planning conversation) for the two
bounded rule relaxations below; partially supersedes ADR-044's
mirror-as-sole-model and "native customize mode is the only editor" clauses;
the "editor drawer performs all editing" clause is superseded by ADR-047; the
style preference schema is extended by ADR-054; the owned-widget list is
extended by ADR-057; ADR-074 supersedes the flat-zone, fixed-feature, and
dedicated-top-Customize clauses with a strict composable version-2 layout

Deprecate the ADR-044 read-only nav-bar mirror as the only widget source and
replace it with a Fennevia-owned customize mode. The `toolbar-widgets`
controller becomes the per-window customize engine: it renders one Fennevia
widget zone in each of the four edge panels from a project-owned layout,
exposes the complete current `CustomizableUI` widget inventory (every placed
area plus `getUnusedWidgets` over `gNavToolbox.palette`, extensions included)
as an opaque-token palette, adds Fennevia-owned placeable widgets
(`show-bookmarks` reveals the right-edge bookmarks surface; `show-downloads`
opens Firefox's `#downloadsPanel` through the existing browser-tools Downloads
action) and the spacer/spring/separator specials,
and accepts a fixed validated edit-operation set (`add`, `move`, `remove`,
`reset-layout`, `set-style`, `reset-style`) with a revision guard. Visual
packing is Firefox-like rather than a trailing chip cluster: the top widget
zone sits between the fixed navigation buttons and the fixed Firefox-tools
cluster, grows to fill remaining toolbar width, and lets `spring` ("Flexible
space") consume that free space so widgets after the spring sit next to the
tools. Left, right, and bottom zones are the same kind of full-width
horizontal row, so `spring` can pack leftover space without changing the
tabs, bookmarks, or downloads panel sizes. A project-owned editor drawer
under the top panel — toggled by a dedicated
top-row control, held open through the #31 popup hold, closed by `Escape` with
focus restoration — performs all editing. The fixed health-gated Fennevia
controls remain fixed and non-removable; zones add to them.

When no layout preference exists, the top zone falls back to the ADR-044
nav-bar mirror, so the deprecated behavior survives only as the default. The
first edit materializes that layout into the `fennevia.customize.layout`
string preference; `fennevia.customize.style` persists the bounded style
tokens (theme, accent, panel surface, chrome background, text, border, blur,
radius, density, surface opacity, saturation, shadow, motion, and font size).
ADR-054 adds bounded edge interaction integers to that same preference; it does
not create another preference or persistence owner.
Those two prefs are strict versioned JSON with a 16 KiB cap, fail safe to defaults
when invalid, are shared across windows through one preference observer per
controller, and contain widget ids and fixed tokens only — never URLs, titles,
input text, browsing data, or private-window state. Style is applied as a
fixed CSS custom-property set on the project frame root, skips color
overrides under forced colors, and is removed on dispose. The separate chrome
background token is applied by NativeUi as `--fennevia-chrome-background` on
`:root#main-window` (the same root NativeUi already owns for activation
attributes). Svelte never writes Firefox-owned `documentElement` styles.
Empty color tokens keep the CSS defaults, including Firefox
`--toolbar-background-color` for the content gutter. ADR-051 maps those frame
CSS color defaults onto Firefox chrome design-system tokens rather than a
private RGB palette.

Owner-approved relaxations recorded here: (a) the layout preference may
persist Firefox widget ids, including extension widget ids, on the privileged
side; extension identity remains banned from logs, diagnostics, serialized
frontend state, CSS variables, and root datasets; (b) the controller may
perform bounded `CustomizableUI` writes — `addWidgetToArea(id, "nav-bar")`
onto the collapsed native nav-bar when placing a widget that has no live node,
recording it in the persisted `adopted` list, and the inverse restore
(extensions return to `AREA_ADDONS`, others to the palette) when the last
Fennevia placement is removed or the layout is reset. Fennevia never mutates
placements the user made natively and never writes any other CustomizableUI
state. Editing is an optional capability on top of the optional zone
capability: missing `Services.prefs` disables editing, and neither joins
activation health. Native customize mode stays available through the Firefox
application menu, complete native reveal, and fail-open; it is not a fixed
top-row control.

**Reasoning:** The mirror restored pinned-extension access but left Firefox as
the only layout owner and covered only the top row. A Fennevia-owned layout
with the full CustomizableUI inventory delivers per-panel widget placement and
style customization while reusing the proven ADR-042/ADR-044 node, icon,
badge, invoke, and popup-anchoring machinery instead of inventing a second
widget system. Collapsed-nav-bar adoption keeps Firefox the owner of widget
nodes, popups, and extension lifecycle, so no panel contents are cloned and
removal restores the native state. Bounded, versioned, profile-local prefs are
the smallest persistence surface that survives restarts and syncs windows
without new storage machinery. Source pins are in
`docs/research/firefox-153-customize-mode.md`; validation lives in
`tests/customize-model.test.mjs`, `tests/firefox-toolbar-widgets.test.mjs`,
and `tests/toolbar-widgets-state.test.mjs`, with the real-Firefox matrix
recorded in `docs/testing-and-recovery.md`.

## ADR-046: Localized widget names and native chrome:// icons via CSS mask

**Status:** Accepted for the Firefox 153.0.4 Windows prerelease boundary, with
explicit project-owner approval (2026-08-19, planning conversation); supersedes
ADR-044's rejection of built-in `chrome://` `list-style-image` extraction

Unused CustomizableUI widgets often have no connected `document.getElementById`
node because XUL palette items live in `gNavToolbox.palette`, which is not part
of the document. API built-ins commonly expose only a Fluent `l10nId` on the
internal widget record, not a group-wrapper `label`. The toolbar-widgets
controller therefore resolves presentation without calling
`wrapper.forWindow()` or `buildWidgetNode()`:

- names from the document or palette node (`label` / `title` / `tooltiptext`
  and `data-l10n-id`); a dedicated per-window sync `Localization` for
  `browser/browser.ftl`, `browser/sidebar.ftl`, `browser/appmenu.ftl`, and
  `browser/screenshots.ftl`, plus allowlisted `link[rel="localization"]`
  hrefs from the chrome document, so `formatMessagesSync` still works after
  chrome `document.l10n` has called `setAsync()`; a small privileged Fluent-id
  map pinned to Firefox 153 `CustomizableWidgets`, XUL palette widgets,
  `screenshot-button`, and `reset-pbm-toolbar-button` (`reset-pbm-toolbar-button2`
  from `ResetPBMPanel`) is resolved before the legacy
  `CustomizableUI.getLocalizedProperty` fallback. Firefox 153/154 logs an
  error before returning empty when that legacy API probes an expected-missing
  properties-bundle key for a Fluent-only built-in, so mapped Fluent labels
  must short-circuit that probe. Wrapper `tooltiptext` values that are still
  properties-bundle keys (`*.tooltiptext2`) or incomplete `%S` format
  strings are dropped;
- built-in icons from computed `list-style-image` when a node exists, otherwise
  a per-window CSSOM cache of `#widgetId` rules (including nested `&` /
  `@media` rules), then a pinned 153 `toolbarbutton-icons.css` URL map, then
  the existing curated `ShellIcon` token.

Bounded `chrome://` and `resource://` icon URLs may enter that window's
in-memory frontend state and a per-element CSS `mask-image` (plus
`-webkit-mask-image`) painted with `currentColor`. This avoids `<img src>` on
context-fill SVGs, which render blank or black. Extension icons remain
`moz-extension://` `<img src>`. Icon URLs follow the same privacy rule as
extension identity: they never enter logs, diagnostics, prefs, CSS variables on
shared roots, or root datasets. Empty, oversized, quoted, or non-allowlisted
values fall back to the curated token or generic glyph.

**Reasoning:** The customize palette is unusable when every unused built-in is
labelled "Toolbar item" with a generic glyph. Palette lookup and Fluent restore
the names Firefox already localizes. Masking the same `chrome://` URLs Firefox
uses in `toolbarbutton-icons.css` keeps theme/forced-colors coupling on
`currentColor` without cloning native nodes. Source pins remain in
`docs/research/firefox-153-toolbar-widget-mirror.md`; validation lives in
`tests/firefox-toolbar-widgets.test.mjs` and
`tests/toolbar-widgets-state.test.mjs`.

## ADR-047: Live four-edge HTML5 drag-and-drop for Fennevia customize mode

**Status:** Accepted for the Firefox 153.0.4 Windows prerelease boundary;
supersedes ADR-045's "editor drawer performs all editing" clause; ADR-074
supersedes flat zone indexes with opaque instance ids and bounded tree paths

Placement editing happens on the live four-edge widget zones, not in a
duplicate zone list. Opening Fennevia customize is a frontend session owned by
the shell host: it sets the existing #31 `popup` hold on all four edges, marks
the project frame with `data-fennevia-customize-active`, and keeps those holds
if a Firefox-owned popup later closes. Pointer hold is not used because
`setPointerHeld(true)` is exclusive and would hide the other edges. The top-host
CustomizePanel becomes the unused-widget palette plus style/reset controls.
Dragging uses HTML5 drag-and-drop on project-owned XHTML only, with MIME
`application/x-fennevia-toolbar-widget` and a payload of opaque palette tokens
or zone indexes — never widget ids. Drops call the existing
`add` / `move` / `remove` edit operations; adopt/restore writes are unchanged.
Widget activation is disabled while the session is open. Keyboard remains a
required path: `Escape` closes the session, `Delete` removes a focused placed
widget, `Ctrl+ArrowLeft/Right` reorders within a zone, and palette
`Enter`/click adds to the last-focused zone. The palette stays in the
top-host CustomizePanel and is centered in the remaining content well using
the #31 collision clearances, including `--fennevia-bottom-clearance`, so it
does not cover the four-edge drop zones. Native `CustomizeMode.sys.mjs` drag
into Firefox areas stays out of scope; native customize mode remains available
from the application menu, complete native reveal, and fail-open.

**Reasoning:** The button-only drawer could not match Firefox customize mode:
widgets were edited as a list instead of on the toolbars the user already sees,
and the four independent Svelte roots cannot share `$state`. Reusing popup hold
and the proven tab-strip HTML5 drag contract keeps the change inside the #31
edge controller and the existing toolbar-widgets write boundary. Validation
lives in `tests/customize-session.test.mjs` and
`tests/toolbar-widget-drag.test.mjs`; the real-Firefox matrix remains in
`docs/testing-and-recovery.md` §6.9.

## ADR-048: Allow Firefox 153+ with an explicit untested-version warning

**Status:** Accepted on 2026-08-19 after owner-confirmed Firefox 154.0 ordinary
runtime; supersedes ADR-036's exact version/BuildID install gate

Keep `firefoxCompatibility` as the **tested** Firefox records, not a closed
install allowlist. The current tested majors are 153 (153.0.4 /
`20260810162159`) and 154 (154.0 / `20260812182057`).

When `RELEASE-MANIFEST.json` is present, Install, Update, Repair, and Enable:

- reject Firefox major versions older than the lowest tested major (153);
- allow 153, 154, and newer majors;
- record `compatibilityKind` as `tested` or `untested-newer`;
- always surface the warning that only the tested majors have evidence and
  that confirming install does not promise that everything will work.

The interactive installer TUI requires an explicit
`confirm-firefox-support` acknowledgement before the existing plan
confirmation. Scripted CLI preview/result lines carry the same warning.
Disable and Uninstall remain available without this gate so an unusable
newer or older Firefox cannot trap AutoConfig in place.

Do not treat a newer major as a validated support promise. Linux, macOS, ESR,
Beta, Nightly, and daily-driver use remain out of scope. A later Firefox still
requires `docs/firefox-update-workflow.md` when internals break.

**Reasoning:** Exact BuildID matching blocked the owner-confirmed Firefox 154.0
runtime and would block every later stock stable until a release republished
the pair. A minimum-major gate plus an explicit no-promise warning lets 154
and later stables install while keeping older-than-153 builds fail-closed.
Evidence: `docs/research/firefox-154-stable-transition.md`.

## ADR-049: Release WinForms setup host with on-demand UAC

**Status:** Accepted after explicit owner request for a normal Windows GUI
setup wizard; partially supersedes ADR-040's "not a graphical installer" and
unconditional "not a self-elevating helper" clauses

**Superseded in part by ADR-097.** The native Rust/Tauri installer replaced
the C# launcher and its EXE elevation protocol. Current builds omit the
launcher source and compiler step. The [WinForms script](../scripts/fennevia-gui.ps1)
remains available as a manual fallback in extracted releases.

Ship `FenneviaSetup.exe` at the extracted release root as the recommended
end-user entry. The executable is a tiny STA launcher compiled during release
packaging with Roslyn `csc /deterministic` when Visual Studio 2022 is present,
or with .NET Framework `csc.exe` plus a fixed PE timestamp and source-hash
MVID when it is not. It starts Windows PowerShell
5.1 with `-Sta -ExecutionPolicy Bypass` only so Mark-of-the-Web extracted
scripts can load; that bypass is not a mutation-check bypass.

The wizard in `scripts/lib/FenneviaGui.psm1` is presentation only. It reuses
`Initialize-FenneviaConsoleHooks`, `Resolve-FenneviaConsoleProfileSelection`,
`New-FenneviaConsolePackageRequest`, `Get-FenneviaConsoleFirefoxSupportWarning`,
and `Invoke-FenneviaPackageAction`. It runs only when `RELEASE-MANIFEST.json`
is present. Source trees keep `scripts/fennevia.ps1` for development. The GUI
never offers development setup, launch, or teardown.

The wizard must:

- list local Firefox builds and registered profile **names** without
  preselecting Firefox's default profile;
- require a second confirmation before using a default profile;
- require the 153/154 testing warning for Install, Update, Repair, and Enable;
- require the displayed `planSha256` before mutation;
- refuse to apply while the selected Firefox is running, without killing it;
- keep copyable output on `<FIREFOX_PROGRAM>` and `<FENNEVIA_PROFILE>`;
- tell the user to keep the extracted release folder.

On-demand UAC is allowed only when a mutating action's selected program
directory is not writable and the user clicks **Continue as administrator**.
Status never elevates. The unelevated host writes a 15-minute
`%TEMP%\fennevia-setup-state-*.json` file with a current-user-only ACL, then
relaunches `FenneviaSetup.exe --resume-state`. The elevated instance must
re-resolve the same package root, recompute the plan, and refuse to apply if
`planSha256` changed. UAC cancel leaves the wizard on the permission page.

This is not an Inno/NSIS/MSI product installer, Add/Remove Programs entry,
LocalAppData package cache, automatic updater, or signed binary. The
transaction, ownership, deletion, and registered-profile contracts are
unchanged.

**Reasoning:** The PowerShell TUI is safe but not a normal Windows setup
experience. A WinForms host can remove that friction for release users without
reimplementing path, hash, or rollback rules. Self-elevation at startup would
over-privilege profile writes; asking only when `Program Files` is not
writable keeps the existing least-privilege default.

## ADR-050: Self-expiring first-paint native hide without delayed-startup shell work

**Status:** Accepted after explicit project-owner implement request
(2026-08-20, planning conversation) to stop the original toolbox flashing on
boot while keeping fail-open; amends ADR-007 and ADR-011 timing only

Register one process-scoped author stylesheet as soon as the Fennevia runtime
starts, before `WindowManager` enumerates delayed-startup windows. The sheet
applies only to `chrome://browser/content/browser.xhtml` roots with
`windowtype="navigator:browser"` and only while `data-fennevia-active`,
`data-fennevia-failed`, and `data-fennevia-native-ui-suspended` are absent.
Hiding properties live in the `0%` keyframe of a 2,000 ms `step-end`
animation whose `100%` keyframe is empty, so `animation-fill-mode: forwards`
restores Firefox cascade values when health does not activate in time.
Setting `data-fennevia-active` cancels the pending animation in the same
style flush that enables NativeUi's seven rest rules.

Do not use a chrome.manifest `style` overlay: Firefox 153 and 154
`ManifestParser.cpp` no longer parse that directive. Do not use an unscoped
agent sheet. Do not move host, bridge, or Svelte initialization before
`browser-delayed-startup-finished`. Disable
`browser.startup.preXulSkeletonUI` from program defaults so the Windows
pre-XUL fake toolbar cannot paint a second native topbar.

Safe start and Firefox safe mode never import the runtime, so the sheet is
never registered. Runtime start failure unregisters the sheet if it was
registered. Registration failure does not fail the runtime; the native
toolbox may flash rather than leave the browser unusable.

Firefox 154 release validation on 2026-08-23 confirmed that clearing
`data-fennevia-failed` during same-task lifecycle disposal makes the
process-scoped selector match again and restarts the pending animation in a
new browser window. Failed lifecycle disposal therefore clears the root state
and every other health marker but retains `data-fennevia-failed` for the
remaining lifetime of that failed browser document. This is the fail-open
gate already selected by this ADR, not durable native-UI hiding or reusable
runtime state.

**Reasoning:** Delayed-startup NativeUi cannot beat first paint. A document-
scoped author sheet registered at AutoConfig import time can. A CSS timeout
that does not depend on JavaScript is the only fail-open that still works
when the privileged runtime hangs after registration. Empty `100%` keyframes
avoid leftover `!important` geometry after the deadline.

Evidence: `docs/research/firefox-153-startup-native-hide.md`.

## ADR-051: Consume Firefox chrome design tokens as the default shell theme

**Status:** Accepted for the Firefox 153/154 Windows prerelease boundary;
amends ADR-026's default color values and ADR-045's empty-style CSS defaults

ADR-088 supersedes the surface/tint source and alpha composition below after
the Firefox 157 Nova transition. The other token mappings remain in force.

Keep the existing `--fennevia-*` token names on `#fennevia-shell-frame-host`.
Change only their default values so an empty customize style follows Firefox's
current chrome design system instead of a private slate/blue RGB palette.

Default mapping (runtime `var()` only; token JSON is not copied):

| Fennevia token                | Firefox chrome token                               |
| ----------------------------- | -------------------------------------------------- |
| `--fennevia-glass-surface`    | `--panel-background-color` mixed to 94%            |
| `--fennevia-glass-tint`       | `--toolbar-background-color` mixed to 82%          |
| `--fennevia-glass-text`       | `--toolbar-text-color` / `--panel-text-color`      |
| `--fennevia-glass-muted`      | `--toolbarbutton-icon-fill`                        |
| `--fennevia-glass-border`     | `--panel-border-color`                             |
| `--fennevia-glass-separator`  | `--chrome-content-separator-color`                 |
| `--fennevia-focus-color`      | `--focus-outline-color` / `--color-accent-primary` |
| `--fennevia-danger-color`     | `--text-color-error`                               |
| `--fennevia-selected-surface` | `--color-accent-primary` at 20%                    |

Those symbols exist on `browser.xhtml` through
`toolkit/themes/shared/design-system/dist/tokens-platform.css`,
`tokens-shared.css`, and `browser/themes/shared/browser-colors.css` on both
`FIREFOX_153_0_4_RELEASE` and `FIREFOX_154_0_RELEASE`. Light and Dark in-app
themes resolve `--color-accent-primary` to `--color-blue-60` /
`--color-cyan-30`. System/native theme keeps `AccentColor`. Forced colors
continue to replace the Fennevia tokens with Canvas/CanvasText/Highlight.

Customize empty `#rrggbb` fields still mean "use CSS defaults." Swatches in
the style editor use documented Acorn hex (gray primitives plus `--color-*-60`
and Storybook `--color-blue-60` `#0062f9`), not Tailwind. NativeUi's content
gutter already uses `--toolbar-background-color`; this change aligns the
owned surfaces with the same official pattern.

**Reasoning:** A content-first shell on stock Firefox should look like Firefox
chrome when the user has not customized style. Inheriting the live chrome
tokens follows Light/Dark/System automatically, picks up HCM layers already
maintained upstream, and avoids a second palette that drifts from Acorn.
Source pins and the selected mapping are in
`docs/research/firefox-153-design-tokens.md`. Static coverage lives in
`tests/tab-strip.test.mjs` and `tests/frontend-build.test.mjs`. Real Firefox
Light/Dark visual review remains `not run`.

## ADR-052: Follow Firefox UI language with project-owned en / zh-Hant catalogs

**Status:** Accepted for the Firefox 153/154 Windows prerelease boundary;
does not add a chrome.manifest `locale` mapping (ADR-016 remains in force)

Fennevia shell copy follows the Firefox UI language, not website
`Accept-Language`. The optional per-window locale bridge reads
`Services.locale.appLocaleAsBCP47` and observes `intl:app-locales-changed`.
The public snapshot is only `{ id: "en" | "zh-Hant" }`:

- every Chinese tag (`zh`, `zh-Hant`, `zh-Hans`, `zh-TW`, `zh-CN`, and
  longer matching subtags) currently maps to `zh-Hant` because there is no
  Simplified Chinese catalog yet;
- every other tag, including Japanese and a missing or throwing
  `Services.locale`, maps to `en`.

Project-owned strings live in typed `src/app/messages/en.ts` and
`src/app/messages/zh-Hant.ts` catalogs compiled into the existing Svelte IIFE
and the Firefox bridge bundle. A small `t()` interpolates `{name}` placeholders
and falls back to English. There is no Fluent `.ftl` tree, npm i18n library,
Fennevia language selector, Simplified Chinese catalog, or RTL `dir` flip
(both supported locales are LTR). Missing locale capability must not fail
window health; host `aria-label` values start as English and are rewritten
from the same catalogs after the snapshot exists.

Firefox-native toolbar widget names remain Firefox Fluent (ADR-046). Bookmark
root titles remain `PlacesUtils.bookmarks.getLocalizedTitle`. Urlbar coverage
still crosses the bridge as fixed enums only; the shell translates its own
generic labels and never receives Firefox localized widget or permission text.

**Reasoning:** Chrome `locale` mappings and Fluent would add privileged
resource surface that ADR-016 omitted on purpose. Bundled catalogs keep the
copy next to the Svelte hosts, stay reviewable without a second toolchain, and
still follow the setting that displays Firefox menus and notifications.
Validation lives in `tests/locale-state.test.mjs`, `tests/firefox-locale.test.mjs`,
and `tests/i18n.test.mjs`. Real Firefox UI-language switching remains `not run`.

## ADR-053: Feature-first source modules with compatibility facades

**Status:** Accepted after the project owner's explicit whole-codebase
refactoring request (2026-08-21); organizational only, with no relaxation of
privileged, fail-open, native-ownership, privacy, or support rules

Keep the existing public TypeScript import paths such as
`src/app/edge-surfaces.ts`, `src/app/bookmark-state.ts`,
`src/firefox/navigation.ts`, and `src/firefox/toolbar-widgets.ts` as thin
facades. Move implementation into feature folders whose files have one primary
responsibility:

- application contracts, validation/copying, pure state reduction, adapters,
  and view derivation are separate;
- Firefox capability/native-data helpers are separate from per-window
  controllers and popup-action coordination;
- Svelte edge surfaces and feature components are separate from the frame
  coordinator;
- shell mounting delegates address-popup and focus ownership to explicit
  coordinators;
- the root stylesheet is an ordered import facade over feature CSS modules;
- `FenneviaInstaller.psm1` loads a fixed reviewed list of implementation
  files for common safety checks, target discovery, ownership, planning,
  transactions, and public output.

Facades are not a second implementation and must not grow feature logic. A
feature folder may use private support facades, but `src/app/` and
`src/shell/` still cannot import Firefox implementations. The installer
loader must never enumerate scripts or accept plugin paths. The CSS import
order is part of the cascade contract. Generated `profile/` files remain
build output and may change only through the documented deterministic build.

This decision adds no dependency, Firefox symbol, runtime resource mapping,
preference, native-DOM mutation, data field, logging field, or support claim.
Behavioral changes require their own decision and evidence; refactoring alone
must preserve focused tests, coverage floors, deterministic cleanup, release
inventory verification, and the complete ordinary CI gate. Real-Firefox mass
matrices are not reclassified as passed by structural equivalence.

**Reasoning:** The former flat files mixed stable contracts, native capability
checks, state copying, UI composition, event coordination, and cleanup. That
made reviews broad and encouraged unrelated edits in files exceeding one or
two thousand lines. Feature folders make privileged ownership and disposal
boundaries visible while compatibility facades avoid a repository-wide public
API migration. Fixed CSS and installer inventories preserve deterministic and
fail-closed behavior instead of replacing monoliths with discovery mechanisms.

## ADR-054: Persist bounded edge-interaction settings through shared shell contracts

**Status:** Accepted after the project owner's explicit configuration request
(2026-08-21); amends ADR-026 and ADR-045 without relaxing keyboard, focus,
popup-hold, fail-open, privacy, or native-UI ownership rules; ADR-067 refines
only the in-viewport in-panel null-`relatedTarget` window-leave classification

Extend the existing `fennevia.customize.style` version-1 JSON object with five
optional bounded integers:

| Setting                   |   Default | Accepted range | Runtime meaning                                                                                                                                            |
| ------------------------- | --------: | -------------: | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `autoHideDelay`           |    300 ms |   100–5,000 ms | Delay after the pointer moves from a panel into page content or another target inside the Firefox window; also the default after a non-pointer hold clears |
| `windowLeaveHideDelay`    |    800 ms |   100–5,000 ms | Delay after the pointer leaves the Firefox window or the window loses focus while a pointer hold remains                                                   |
| `temporaryRevealDuration` |  1,200 ms |  400–10,000 ms | Default duration for a bounded programmatic reveal such as `show-bookmarks`                                                                                |
| `shortcutHintDuration`    |    600 ms |    0–10,000 ms | Duration of the existing edge keyboard-shortcut tip animation; `0` omits the tip from the rendered shell                                                   |
| `edgeTriggerSize`         | 12 CSS px |    6–24 CSS px | Shared invisible pointer strip and corner-arbitration thickness                                                                                            |

Older version-1 values omit these keys and receive the defaults. Any malformed,
non-integer, or out-of-range value fails safe through the existing default-style
path. The Fennevia customize drawer exposes the five values in an
**Interaction** section together with the existing density and motion controls;
all controls have visible labels, current values, helper text, and native
keyboard-operable inputs. Resetting appearance and interaction clears the same
style preference.

The toolbar-widgets preference observer republishes the validated snapshot to
each window. `mount-shell` applies it to the one shared edge controller and the
project frame. A surface `pointerout` with a non-null `relatedTarget` is an
in-window exit and uses `autoHideDelay`; a null target is treated as leaving the
browser window and uses `windowLeaveHideDelay`. The window-level `pointerout`
and `blur` listeners provide a fallback for an event that does not finish on the
surface root. If both layers observe the same exit, the controller keeps and,
only when the classification changes, rearms the one tracked hide timer.
Changing the applicable setting while that timer is pending also cancels and
rearms the same timer from the update moment. The temporary duration becomes
the default for later programmatic reveals; an explicit feature duration
remains explicit. Trigger size updates both the frame-scoped CSS variable and
`resolveEdgeAtPoint()` input from the same controller snapshot, so painted hit
geometry and corner arbitration cannot drift. Shortcut-tip duration updates the
existing frame-scoped CSS animation. A zero value prevents the Svelte footer
from rendering at all, including the initial frame; a non-zero value preserves
the same animation and uses a discrete, non-fading expiry under reduced motion.

Focus, keyboard, and popup holds remain authoritative regardless of the chosen
duration. The four fixed keyboard reveal paths, `Escape`, focus restoration,
modal/customize/DOM-fullscreen suspension, zero permanent layout, and complete
disposal are unchanged. The bounds keep the target narrow and prevent a very
large invisible overlay from consuming browser content.

This change adds no preference name, observer, JavaScript timer, host, native
Firefox symbol, network access, browsing-derived data, private-window activity,
arbitrary CSS, or log field. Standard `PointerEvent.relatedTarget` and the
existing window `blur` listener provide only ephemeral event classification;
the result is not persisted or logged. The existing 16 KiB cap and fixed
integer schema remain the persistence boundary. Focused validation covers
old-pref migration, bounds, cross-window persistence, both pointer-exit paths,
pending-timer rearming, default temporary duration, zero-disabled shortcut
tips, trigger wiring, localization parity, and generated artifacts. The
real-Firefox interaction rows remain release-matrix work.

**Reasoning:** The fixed timings and 12px hit strip were safe defaults but made
the shell unnecessarily rigid across pointer precision and work styles. Reusing
the accepted customize preference, shared #31 controller, and existing
shortcut-tip animation provides useful choice without creating per-surface
behavior, a second timer, or an unrestricted geometry editor.

## ADR-055: Use bounded project-owned context actions on every edge panel

**Status:** Accepted for the project-owner request on 2026-08-21; source and
automated validation complete, real-Firefox interaction matrix not run

Give each of the four project-owned edge panel roots one common context-menu
owner. Right-click on neutral panel content opens a menu with a fixed useful
edge action: Firefox Settings on top, New Tab on left, Manage Bookmarks on
right, and Firefox Downloads on bottom. Capability-backed common actions add
Customize Fennevia, Customize Firefox Toolbar, and Show Original Firefox
Toolbar. More specific descendants own their own context behavior and stop
propagation: a left tab keeps ADR-041's complete Firefox-owned tab menu, while a
right bookmark row uses ADR-029's bounded open/folder/Library menu. Because the
panel listener is native and Svelte descendant handlers are delegated, the
parent must return without preventing or stopping recognized item events; the
specific descendant consumes them when its handler runs.

The common menus are project-owned XHTML below their existing surface roots.
They contain fixed localized text and ordinary typed actions only; Svelte does
not acquire a Firefox window, popup, tab, Places node, or controller. Native
actions continue through the tabs, bookmarks, and browser-tools adapters. A
native popup receives the stable edge panel element as its temporary host
before the project menu is removed. Do not create another native context menu,
clone Firefox toolbar or Places commands, or add fake disabled entries.

Use `role="menu"` and `menuitem`, focus the first action, support Arrow Up/Down,
Home/End, Escape, Context Menu key, and Shift+F10 through normal browser
`contextmenu` dispatch, and restore the initiating control when keyboard
dismissal requests it. Clamp placement to the one project frame. The existing
per-edge popup hold prevents auto-hide. Pointer exit alone does not dismiss the
menu or its working panel. An outside pointer press, window blur, surface hide,
action completion/failure, Escape, or component disposal closes the menu and
releases listeners and holds. A focused menu item must be blurred before
pointer-origin teardown so removal cannot strand the shared focus hold;
keyboard dismissal restores its initiating control. When an action opens a
Firefox-owned popup, retain the same hold until the existing browser-tools
popup-close subscription releases it. Add no edge trigger, hide timer, global
z-index scheme, or window-global flag.

This change stores no context-menu preference or history and introduces no
network resource, dependency, telemetry, or diagnostic field. The only
ephemeral item identifiers are existing context-bound opaque tab/bookmark IDs;
URLs, titles, native nodes, and private-window state are not logged or
persisted. Missing required privileged owners remain typed fail-open
capabilities. Source pins, rejected alternatives, and validation are recorded
in `docs/research/firefox-153-154-panel-context-actions.md`.

**Reasoning:** Every Fennevia-owned surface should provide a predictable useful
right-click path without surrendering native policy where Firefox already has
the correct owner. One shared bounded menu pattern preserves consistent
keyboard, focus, hold, and cleanup behavior, while descendant-specific menus
keep tab and bookmark semantics accurate.

## ADR-056: Proxy hidden-toolbox Firefox popups without revealing original chrome

**Status:** Accepted for the project-owner request on 2026-08-22; source and
focused automated validation complete, real-Firefox placement matrix not run.
The `#notification-popup` clause is superseded by ADR-057.

Keep every native popup, doorhanger, prompt, command, focus rule, security
delay, and action Firefox-owned. While healthy active mode is unsuspended and
the original toolbox is still hidden, classify any non-excluded top-level XUL
popup whose current anchor, trigger, or `document.popupNode` is below
`#navigator-toolbox`. Instead of adding that popup to NativeUi's complete-chrome
reveal hold, defer through `popupshown` and move the still-Firefox-owned popup
to one fixed project-owned XHTML proxy anchor through the Firefox 153/154
`XULPopupElement.moveToAnchor()` contract.

The proxy is a non-interactive, `aria-hidden`, 1-by-1 element at the frame's top
inline-end. Its fixed ID, parent, and inline style are required health state;
NativeUi observes them, removes the element on every cleanup path, and retains
only per-window popup references, one-turn timers, and privacy-safe counts.
Popup IDs, labels, URLs, origins, extension identity, permissions, and contents
do not cross into project state or diagnostics. Native anchor nodes remain in
place and are never reparented, clicked, or cloned.

Delay the generic move by one event-loop turn after `popupshown`. This lets an
existing feature-specific bridge move a toolbar-widget popup to its exact
clicked Fennevia button first; a popup already anchored inside the Fennevia
frame then wins and the generic move is abandoned. Existing panel-ID handoff
tokens also remain authoritative.

Do not proxy tooltips, `#tab-preview-panel`, popups with
`nopreventnavboxhide="true"`, content- or sidebar-anchored popups, token-listed
handoffs, popups already attached to a Fennevia host, suspended environments,
or popups opened while the user has deliberately revealed native chrome.
Missing or ineffective `moveToAnchor()` keeps the prior complete-chrome reveal
for that popup. A thrown move is a fixed, privacy-safe NativeUi failure that
suspends hiding before per-window fail-open cleanup. Customize mode, native and
tab dialogs, DOM fullscreen, open sidebars, explicit Urlbar/original-toolbar
handoffs, emergency fallback, and safe start are unchanged.

This relationship-based rule covers automatic/full-page translation,
bookmark/page-action/recommendation panels, and future toolbox-anchored XUL
popups without maintaining feature-specific IDs. ADR-057 removes the shared
`#notification-popup` security owner from this rule. Source pins, inventory,
rejected alternatives, and pending real-browser rows are recorded in
`docs/research/firefox-153-154-native-popup-proxy.md`.

**Reasoning:** The earlier reveal rule kept security-sensitive Firefox UI
reachable but exposed the entire original chrome for every transient popup.
Firefox's supported popup contract already separates popup content ownership
from its visual anchor. A project-owned placement point preserves the native
security surface while keeping Fennevia's content-first shell stable; explicit
fallback is safer than hiding a popup whose current Firefox build cannot be
moved.

## ADR-057: Keep Firefox security notifications native and delegate a placeable translations widget

**Status:** Accepted for the project-owner request on 2026-08-22; source and
focused automated validation complete; the owner-observed Firefox 154 AMO path
uses the accepted complete-native-chrome fallback, and post-fix real translation
validation remains pending

Never move the shared Firefox `#notification-popup` after it opens. Before its
first position is chosen, preserve Firefox's lazy `window.PopupNotifications`
initialization and wrap only its stored `_getVisibleAnchorElement` callback.
Run the original callback first. While Fennevia is healthy, active, hidden, and
the requested or resolved anchor belongs to the retained toolbox, return the
existing project proxy anchor; otherwise return Firefox's result unchanged.
Track a panel initially anchored there as proxied without calling
`moveToAnchor()`. If the lazy descriptor/callback is unavailable, the anchor is
not the proxy, or native chrome is deliberately revealed, use the existing
complete-native-chrome hold as fail-open. Restore the exact lazy descriptor or
materialized callback on failure, unload, and disposal. Do not inspect
notification children, IDs, origins, permissions, extension identity, labels,
or actions.

This clause supersedes only ADR-056's `PopupNotifications` coverage. Firefox
153/154 resets each notification's anti-clickjacking timestamps on
`popuppositioned`; `XULPopupElement.moveToAnchor()` after `popupshown` therefore
restarts the security delay and can make extension-install confirmation appear
unusable. The explicit owner panel covers install progress/confirmation/
failure, extension permissions, site permissions, password, WebAuthn, and any
other current or future family routed through the same Firefox owner. The
pre-open route avoids both a second security-timer reset and unnecessary
original-chrome reveal; Firefox-native reveal remains the safety fallback.
The owner-observed Firefox 154 AMO path currently exercises that fallback and
shows complete native chrome. This is accepted current behavior, not a failed
suppression claim; no AMO-specific prompt interception is added.

Add one optional fixed `translate` action and one Fennevia-owned placeable
`show-translate` widget. A semantic project button passes its real activation
event and exact project host to the privileged browser-tools boundary. That
boundary calls the per-window Firefox 153/154
`FullPageTranslationsPanel.open(event)` owner and, only for
`#full-page-translations-panel`, routes `PanelMultiView.openPopup()` to the
clicked host. Firefox 153/154 starts a private asynchronous open operation but
returns from `open()` before that operation reaches the popup call, so retain
the narrow route until `popupshown` or a bounded timeout. Restore the native
method in `finally`, retain the existing popup hold and deterministic disposal,
and let
Firefox own language lists, settings, model state, errors, focus, commands,
translation, and telemetry. If the owner is absent, expose `translate: false`
and disable the widget without failing shell activation.

The browser-tools contract now contains ten fixed actions and availability
booleans, seven popup actions, twenty required Firefox capabilities, and one
optional translation capability. The only new transient value crossing the
boundary is the initiating UI event; it is neither serialized nor retained.
No page text, URL, title, language, translation state/result, model data, panel
content, or extension/security-prompt data enters frontend state, persistence,
diagnostics, or logs.

**Reasoning:** Firefox intentionally couples `#notification-popup` positioning
to security timing, so a generic post-open movement is not ownership-neutral.
Routing the owner callback before its first position preserves one native
security-delay cycle; wrapping the lazy descriptor avoids changing owner
materialization order. The built-in translation panel has a separate feature
owner whose supported open path can be routed at the moment it opens. These
policies preserve the native owner in both cases while choosing the least
invasive safe placement for each class. Source evidence, rejected
alternatives, and pending real rows are recorded in
`docs/research/firefox-153-154-install-notification-and-translations-widget.md`.

## ADR-058: Model native tab indicators as closed state and owned semantic SVGs

**Status:** Accepted for the project-owner request on 2026-08-22; Firefox
153.0.4/154.0 source and complete automated validation complete; real Firefox
visual and capture-state validation pending

Extend the existing ordinary tab snapshot with optional
`sharing: "camera" | "microphone" | "screen"` and `crashed: true`. Read only
the native tab's `sharing` and `crashed` attributes. Reconcile sharing through
its exact `TabAttrModified` name; reconcile crash entry through Firefox's two
top-frame crash events and crash removal through `TabRemotenessChange` plus the
existing busy/image updates. Unknown sharing values are omitted. Never expose
Firefox's private browser `_sharingState`, WebRTC records, origin, paused state,
device identity, permission detail, or native objects.

Render loading, fallback, audio, pin, close, picture-in-picture, capture, and
crash visuals with project-authored current-color inline SVGs. Capture, crash,
and picture-in-picture are read-only status badges inside the primary tab
button; their localized state appears in that tab's accessible name. They are
not controls. Audio mute/resume, pin/unpin, and close remain semantic sibling
buttons. Give the optional audio action its own named grid area before fixed
pin and close areas; status badges remain inside the flexible tab area. Animate
only the existing `busy` loading icon and stop its rotation under reduced
motion without removing the state.

Do not copy Firefox's theme SVGs or native tab markup. Do not add tab notes,
pending/discarded controls, tab groups, split view, or generic unknown-icon
discovery through this decision. Firefox remains the owner of capture
permissions, prompts, stop-sharing actions, and authoritative native UI.

**Reasoning:** Firefox 153.0.4 and 154.0 already collapse active tab capture to
three presentation values and publish changes through the existing tab event
path. Reusing that narrow contract supplies the requested microphone and peer
indicators without exporting a broader privacy-sensitive WebRTC record. Named
grid areas keep true actions aligned, while owned SVGs provide a coherent,
accessible visual language without a new runtime asset or upstream-theme
dependency. Source pins, rejected alternatives, privacy limits, and pending
real-browser rows are recorded in
`docs/research/firefox-153-154-tab-status-indicators.md`.

## ADR-059: Present connection and tracking protection as one Firefox Trust shield

**Status:** Accepted for the project-owner request on 2026-08-22; Firefox
153.0.4/154.0 source and focused automated validation complete; real Firefox
visual and panel-handoff validation pending

Replace the separate visible HTTPS/site-information and ETP/protections
controls with one semantic Trust button. Embed the launcher instance at the
leading edge inside its shared address frame, matching Firefox's Urlbar
information architecture, and render one full-width Trust row in the centered
address popup. Firefox 153.0.4 and 154.0 enable the Trust Panel that
combines privacy/protection and connection information behind
`#trust-icon-container`; both existing `site-information` and `protections`
bridge actions already call the same `gTrustPanelHandler.showPopup()` owner.
The combined button invokes `site-information` and remains unavailable unless
both retained capabilities passed health. Keep both bridge actions, legacy
identity/protections anchors, panel fallback order, and native recovery paths;
this decision changes presentation, not privileged ownership.

Render Firefox's packaged
`chrome://browser/skin/trust-icon-active.svg`,
`trust-icon-disabled.svg`, `trust-icon-insecure.svg`, and
`trust-icon-warning.svg` as fixed CSS masks painted with `currentColor`. Do not
copy the SVG bytes, put a `chrome://` URI in generated CSS, use a network
resource, or render the context-fill assets as `<img>`. The exact URI map lives
in one project component and remains subject to Firefox-update revalidation.

Derive the four icon states only from the existing closed connection and
tracking-protection enums. Network-error and certificate-override states use
`warning`; associated, certificate-error, HTTPS-only-error, and not-secure
states use `insecure`; a secure page with an ETP exception and unavailable connection
state use `disabled`; remaining secure, internal, extension, local, qualified,
and verified states use `active`. Warning and insecure connection meaning takes
priority over an ETP exception, matching Firefox's class/CSS precedence. The
button's icon is decorative and `aria-hidden`; its localized accessible name
and popup summary include both complete bounded labels. The fixed footprint
must not move adjacent controls.

Firefox remains authoritative for certificates, tracker lists, ETP mutation,
site data, breach alerts, HTTPS-only controls, panel text, and every action.
The existing snapshot does not expose Firefox's asynchronous breach status, so
Fennevia does not invent or claim a breach variant; complete current details
remain in the native panel. No URL, origin, certificate, tracker, exception
principal, native class, node, or handler is added to frontend state, logs,
persistence, diagnostics, or a network request. Referencing Firefox's packaged
MPL resource without copying it adds no project third-party artifact, so
`THIRD_PARTY_NOTICES.md` remains unchanged.

**Reasoning:** The supported Firefox versions already define one Trust entry,
one panel owner, and one four-state icon family for connection plus tracking
protection. Mirroring that information architecture removes duplicate controls
and uses the browser's current visual vocabulary while retaining Fennevia's
bounded state boundary, semantic naming, deterministic layout, and complete
native fallback. Source pins, exact asset mapping, rejected alternatives,
privacy limits, tests, and pending real-browser rows are recorded in
`docs/research/firefox-153-154-unified-trust-shield.md`.

## ADR-060: Reuse packaged Firefox icons for exact native-equivalent shell controls

**Status:** Accepted for the project-owner request on 2026-08-22; Firefox
153.0.4/154.0 source review and complete automated validation finished; real
Firefox visual validation pending

When a Fennevia control or read-only state has an exact semantic counterpart
in supported Firefox, render the corresponding installed `chrome://` or
`resource://` icon through one fixed `FirefoxIcon.svelte` allowlist. Paint the
resource as a `currentColor` CSS mask, keep it decorative and `aria-hidden`,
and retain the accessible name on the owning button or state. The map must not
accept an arbitrary URL, derive one from user data, interpolate one into the
generated stylesheet, copy Firefox SVG bytes, or fall back to a network load.

This applies to top navigation and browser tools; address-popup search, close,
and native-access actions; bookmark hierarchy and external-open affordances;
download summary and closed state glyphs; customize close; and tab fallback,
loading, audio, picture-in-picture, sharing, crash, pin, close, and new-tab
visuals. In particular, Settings uses Firefox's packaged
`chrome://global/skin/icons/settings.svg` gear instead of the former
sun-like project glyph. The native `loading.svg` owns its animation and
reduced-motion behavior; Fennevia must not add a second rotation.

Dynamic site favicons and extension-provided icons remain bounded data images,
not substitutions from this fixed map. ADR-059's Trust icon keeps its separate
closed state map. Windows caption controls remain project-owned SVGs because
their platform/window-state semantics have no equivalent fixed Firefox asset;
the ambiguous shield, zoom, and generic widget fallbacks may likewise remain
owned. A customize spacer remains a non-icon gap marker. `ShellIcon.svelte`
must contain only those reviewed exceptions.

Pinned toolbar-widget fallback paths are also supported-version data. Firefox
153 uses `send-tab-20.svg`, Firefox 154 uses `send-tab.svg`, and both supported
versions package the common IP Protection off-state asset used by the fallback
map. Prefer the live computed-style/CSSOM URL; use the version-aware pinned URL
only when Firefox does not expose one. Every Firefox stable update must
revalidate the fixed icon map and version branch. Missing or drifted resources
must not trigger resource discovery or a network fallback; required shell
failure still restores native UI.

This decision supersedes only ADR-058's project-authored tab-SVG and custom
loading-rotation clauses and the custom-glyph default recorded by ADR-037. It
does not change ADR-058's state boundary, action placement, accessibility,
privacy, or Firefox ownership. It extends ADR-046 and ADR-059's existing
packaged-resource mask precedent to the rest of the exact native-equivalent
shell vocabulary.

**Reasoning:** Firefox 153.0.4 and 154.0 package a coherent 12–16 px icon family
for these exact browser concepts. Reusing those resources aligns weight,
silhouette, theme color, and reduced-motion behavior with stock Firefox while
removing duplicate visual maintenance. Fixed installed-package references add
no copied third-party artifact, dependency, runtime network request, or content
mapping, so `THIRD_PARTY_NOTICES.md` remains unchanged. Source pins, the full
project audit, exceptions, security review, validation, and remaining risk are
recorded in
`docs/research/firefox-153-154-native-shell-icons.md`.

## ADR-061: Project Firefox's native Urlbar provider results through opaque per-window actions

**Status:** Accepted for the project-owner request on 2026-08-22; Firefox 154.0
query-contract and production-panel probes passed; focused implementation is
complete; the representative-provider and release interaction matrices remain
pending

Extend the existing centered address/search popup with the current results
produced by Firefox's own Urlbar provider pipeline. This is an explicit owner
approval for bounded result title/description text and source-validated icon
references to exist in only the owning window's frontend memory while the popup
is active. It narrowly supersedes ADR-031's prohibition on provider results
crossing the bridge and its native-only ownership of suggestion rendering.
ADR-031's fixed security/permission summary, complete native handoff, retained
native DOM, and Firefox-owned command/prompt/security behavior remain in force.

Resolve each window's existing `gURLBar` input, child/parent controller, and the
parent's shared `ProvidersManager`. Do not construct or register a search
engine, provider, manager, parent controller, or native view. For a project
query, synchronously substitute only `gURLBar.controller` with a narrow proxy,
call the existing `gURLBar.startQuery()`, and restore the exact original
controller identity on every success and throw path before returning from the
synchronous call. This deliberately keeps Firefox's private
`UrlbarQueryContext` construction and input state. The proxy sends that context
to the existing manager with a proxy of the native parent controller that
overrides only `receiveResults` and `view`; all other values and methods remain
bound to the native owner. The native view receives no callback and opens no
row. Replacement, close, fallback, and disposal cancel the exact active context
through the shared manager; Fennevia never owns or tears down shared native
objects.

Publish immutable, bounded snapshots containing only closed result/source
enums, title, description, validated local Firefox/extension/data-image icon,
heuristic state, direct/native execution class, and a current-query opaque
token. Keep the native result in a per-window registry behind that token. Raw
payloads, provider names, result URLs as navigation authority, engine objects,
controllers, browsers, windows, events, principals, native rows, and private
state never cross into `src/app` or Svelte. Unknown and rich row-dependent
tip/dynamic results are labelled as requiring the complete native Urlbar; they
must not become silent or guessed actions.

Execute direct rows by resolving the current token and invoking that window's
existing `gURLBar.pickResult()` with only a bounded activation gesture. Apply
the same synchronous input-controller proxy around the call so a
Firefox-owned search-mode transition can issue its follow-up query in the
project view. Enter with no selected result retains ADR-028's raw native
submission. Native-class results preserve the draft, close the owned popup,
reveal/focus the retained native Urlbar, and run the native query path.

Firefox remains the sole owner of query contexts, registered providers,
tokenization, source selection, ranking/muxing, autofill, deduplication,
history/bookmarks/open tabs, search engines and remote suggestions, private
preferences/policy, telemetry, destinations, principals, result actions, and
prompts. Fennevia adds no query/result telemetry, persistence, clipboard,
diagnostic, log, or network sink. Query/result strings, URLs, titles, icon
references, and tokens never enter error metadata, datasets, or CSS variables.
Projected result strings/icons/tokens clear on close, tab switch, handoff,
failure, and disposal. The existing popup draft remains only while editing or
for raw submission/native handoff; ordinary close/disposal reverts the native
input.

Missing or renamed input/controller/manager/result/pick capabilities fail shell
health open to native Firefox. Runtime query or pick failure clears the project
result registry while retaining raw submission and complete native handoff.
Every synchronous proxy call performs guarded exact-identity restoration before
propagating its callback or restoration error; late callbacks are rejected by
per-window query revision even when provider completion timing drifts.

**Reasoning:** Firefox already implements the full suggestion/provider system,
and the owner wants that system in Fennevia's sole custom editable panel. The
shared-manager contract is the smallest path that retains Firefox policy and
execution while avoiding native view ownership. A direct listener was rejected
because Firefox opens its view and closing it cancels the query. A new parent
controller was rejected because it owns preference-observer lifetime without a
public teardown. Custom providers/endpoints, hidden native rows, native DOM
movement, payload serialization, direct frontend navigation, and reconstructed
rich results were also rejected. Exact source pins, compatibility-canary review,
probe evidence, privacy boundary, and remaining test rows are recorded in
`docs/research/firefox-153-154-native-urlbar-suggestions.md`.

## ADR-062: Preview tab reordering with spatial continuity inside the owned strip

**Status:** Accepted for the project-owner request on 2026-08-22; Firefox 154.0
source review and the complete ordinary gate are finished; the real Firefox
visual/assistive-technology matrix remains pending

Keep ADR-041's HTML5 drag, opaque tab ID, pinned-partition `move` action, and
existing left-edge hold. Use the complete existing Fennevia-owned tab row as
`setDragImage()` and align its hotspot to the pointer's position within that
row. The browser ghost may visually mirror only title/favicon content already
rendered in the same owning window. Do not capture a page thumbnail, construct
a bitmap, copy native tab DOM, or add a second drag owner.

For each accepted final index, derive only a closed `up` or `down` presentation
token for intervening project rows. While the pointer remains in the source
list, move the actual project-owned source row with an immediate inline
`translateY`, preserving the initial pointer-to-row offset and clamping it to
the pinned or unpinned partition. Transform intervening rows by exactly one
owned row plus the shared gap, exposing a destination-sized gap. The source row
is solid and raised while following the pointer; after list leave it returns to
a low-opacity dashed origin while the browser drag ghost continues outside.
Keep ADR-041's insertion marker at the visible gap. Capture row midpoints and
heights before transforms begin and compensate them for list movement and
scrolling during drag, so animated rows never change their own hit-test
thresholds. Drag leave clears the live transform, shifts, and marker while
preserving geometry and the shared hold for valid re-entry. Mismatched payload,
drop, drag end, and disposal clear geometry, transforms, marker, and the hold.

Use the existing 180 ms shell motion token and easing for interruptible
background-row transforms; the established reduced-motion token reduces that
duration to 1 ms. The direct-manipulation source row never delays its pointer
transform. Forced-colors mode must retain a visible source treatment. Expose
the ordinary default cursor, matching Firefox's native tab drag, give
unselected rows a restrained hover response, and keep fixed secondary-action
slots while showing non-audio actions on row hover/focus or selected state.
Under ADR-063, a target window overlays an aria-hidden generic tab-shaped row
at its accepted gap, using only a fixed localized label and packaged tab icon;
it does not clone the source row or copy source identity. This preserves
Firefox's same-document animation boundary while making the target landing
space visible. This changes presentation only; it adds no new Firefox bridge,
observer, timer, native DOM mutation, surface controller, or health capability.

Retain `Ctrl+Shift+ArrowUp/Down`, declare it with `aria-keyshortcuts`, and use
one visually hidden polite output to announce a successful pointer or keyboard
move as bounded title plus final ordinal. The announcement is text only and is
cleared at component disposal. No title, URL, favicon value, geometry, or
announcement enters drag data, a root dataset, logs, diagnostics, persistence,
clipboard, telemetry, or a network request.

**Reasoning:** Firefox 154's
[`drag-and-drop.js`](https://github.com/mozilla-firefox/firefox/blob/032a9fc1ac0cc3209f7c142744ba2e40847c8086/browser/components/tabbrowser/content/drag-and-drop.js)
moves the same-document source tab directly under the pointer while
intervening native tabs move aside, and its
[`tabs.css`](https://github.com/mozilla-firefox/firefox/blob/032a9fc1ac0cc3209f7c142744ba2e40847c8086/browser/themes/shared/tabbrowser/tabs.css)
animates those transforms unless reduced motion is requested. Fennevia adopts
that spatial relationship independently within its own vertical XHTML list;
it does not copy Firefox selectors, code, timing, or native-DOM strategy. The
project's full-row ghost gives better identity than the former primary-button
ghost, while shifting siblings communicates the prospective order more clearly
than a marker alone. Exact source pins, rejected alternatives, privacy review,
validation, and remaining real-browser rows are recorded in
`docs/research/firefox-154-tab-drag-spatial-preview.md`.

## ADR-063: Coordinate cross-window tab transfer and native-style detach

**Status:** Accepted for the project-owner request on 2026-08-22; Firefox
154.0 source review and the complete ordinary gate are finished; the real Firefox
multi-window, content-drop, external-application, and recovery matrix remains
pending

Supersede ADR-041's same-window-only drag payload and ADR-062's corresponding
terminal cleanup assumptions without changing ADR-062's spatial preview. A
tab drag now begins at the typed Firefox boundary and registers exactly one
short-lived process-owned transfer containing the source context, normal or
private window kind, pinned state, active-state predicate, and native tab. The
frontend receives only a bounded random drag ID for its own source lifecycle;
the native tab never leaves `src/firefox/`, and the drag ID never enters the OS
transfer payload.

Clear `DataTransfer` at drag start and add only the fixed
`application/x-fennevia-tab-transfer` type with the constant value `1`. Do not
add `text/plain`, a URL, title, favicon, opaque tab-registry ID, random drag ID,
or native value. Target Fennevia tab strips use the custom type only as a
presence marker and inspect the one active transfer through their own typed
bridge. This prevents browser content or another application from treating an
internal handle such as `tab-registry-3-handle-2` as a navigable URL.

Use `gBrowser.moveTabTo` for a drop in the source strip and
`gBrowser.adoptTab` for a same-kind target Firefox window, clamped to the
target's pinned or unpinned partition. A target-strip drop uses the indicated
insertion point. A drop over another Firefox window's content uses that
window's end position. The target browser window's capture listener handles
the parent chrome event before Firefox's post-dispatch forwarding to the remote
content process, then prevents that content drop and invokes the target bridge.
No screen-coordinate hit test guesses which application owns the release
point. Normal and private windows cannot inspect, accept, or resolve each
other's transfer.

On same-kind target-window `dragenter` or `dragover`, activate the target's
existing shared left pointer hold before project-frame routing so its hidden
tab surface reveals even when the first event lands over browser content. Keep
that hold while the pointer crosses between target content and the target list.
Firefox emits internal chrome-target `dragleave` events with a non-null
`relatedTarget`, but its actual window `eDragExit` produces `dragleave` with a
null `relatedTarget`. Ignore the former and clear on the latter, so crossing
nested descendants cannot leave an unbalanced counter or stale target row.
Actual window leave, target drop, observed drag end, setup failure, component
disposal, or window disposal clears target preview state and releases the
hold. Do not add a target-only hide timer: the #31 edge controller remains the
sole delayed-hide owner.

While an external drag has a valid target index, append one aria-hidden,
non-interactive project-owned layout slot with the existing tab-row height to
the target list. The slot participates in flex layout but remains visually
hidden. It reserves the destination row consumed by the transform-only
preview, so a short target list grows naturally instead of reporting
transformed overflow and showing a spurious scrollbar. Overlay a visible,
pointer-transparent generic preview row at the exact insertion geometry; it
uses a fixed localized “Moving tab” label and packaged tab icon, never a title,
URL, favicon value, or copied source DOM. Browser-content dragover previews the
append position, list dragover previews the resolved pinned-aware position,
and project-frame space outside the list has no landing preview. A genuinely
height-constrained list keeps its ordinary scroll behavior. Clear both slot
and visible preview on every terminal path, including a no-drop target-window
exit.

ADR-072 supersedes only the “outside the list” hit-test boundary above: the
project-owned tab-strip wrapper now maps its gap and New Tab region to the
nearest list end, while project-frame space outside that wrapper still has no
landing preview.

If no Fennevia target consumes a non-cancelled drag, honor
`browser.tabs.allowTabDetach` and call `gBrowser.replaceTabWithWindow` with
the bounded release point. A sole-tab source remains unchanged because it is
already its own browser window. `Escape`/`mozUserCancelled`, disabled detach,
stale source state, component disposal, and window disposal cancel without
creating a window. A window-capture `dragend` listener owns the ordinary
frontend cleanup path. Cross-window adoption can remove the project-owned
source row before that event traverses the source window, so source snapshot
reconciliation is a second, idempotent completion signal: when the active
dragged ID no longer exists in that window, clear only local spatial state and
the shared left-edge pointer hold, then release focus/keyboard holds after DOM
reconciliation only when focus is no longer inside that source surface. Do not
call source `endDrag` from this fallback while the target is consuming the
transfer. Same-window reorder keeps the ID and cannot trigger it; intentional
focus elsewhere in the source surface remains held; a later `dragend`
converges on the already-cleared state. Exact listeners, native handle, and
completed token are removed or replaced deterministically.

The owner's explicit cross-window request approves a narrow revision to the
former blanket prohibition on a process-global or cross-window native tab
handle: one native tab may exist only in this privileged, ephemeral,
single-active-drag coordinator. It is never serialized, copied into another
window's reactive state, logged, persisted, exposed to content, or shared
across normal/private boundaries. No browsing-derived process-global snapshot,
history, URL, title, favicon, principal, browser, or page data is added. This
exception does not authorize a general cross-window registry or relaxation for
any other feature.

`adoptTab` and `replaceTabWithWindow` are required current-version
capabilities. Missing or renamed methods fail health open to retained native
Firefox tabs; a failed target adoption leaves the source transfer available
for safe cancellation or detach. No native tab DOM is copied, mounted,
reparented, or removed by Fennevia.

**Reasoning:** Firefox 154's
[`drag-and-drop.js`](https://github.com/mozilla-firefox/firefox/blob/032a9fc1ac0cc3209f7c142744ba2e40847c8086/browser/components/tabbrowser/content/drag-and-drop.js)
adopts a native tab into a target window and detaches an unconsumed tab after
drag end. Its vertical expand-on-hover path waits for
`SidebarController.expandOnHoverComplete` before final moving-tab sizing, while
[`tabbrowser.js`](https://github.com/mozilla-firefox/firefox/blob/032a9fc1ac0cc3209f7c142744ba2e40847c8086/browser/components/tabbrowser/content/tabbrowser.js)
owns `adoptTab` and `replaceTabWithWindow`. Firefox's
[`EventStateManager.cpp`](https://github.com/mozilla-firefox/firefox/blob/032a9fc1ac0cc3209f7c142744ba2e40847c8086/dom/events/EventStateManager.cpp)
forwards a remote-target drag only from `PostHandleEvent`, after parent chrome
DOM dispatch, records whether chrome alone accepted `dragover`, and separates
internal target changes from a real `eDragExit` through the generated
`dragleave.relatedTarget`. Fennevia needs a minimal
process-level rendezvous because its project tab strips are independent Svelte
roots and native tab objects cannot enter HTML drag data. The selected design
keeps Firefox's tab-transfer policy at the privileged boundary, avoids a
navigable fallback payload, avoids mistaking a covered background Firefox
window for the foreground non-Firefox drop target, and preserves native-style
detach for drops outside Firefox. The target drop handler's synchronous
adoption and the separate source drag-end handler also support the conservative
source-snapshot fallback above; the missing source-window event path remains a
project inference confirmed by the owner's report, not a claimed Firefox
guarantee. Exact source evidence, rejected alternatives,
privacy analysis, validation, and pending real-browser rows are recorded in
`docs/research/firefox-154-cross-window-tab-drag.md`.

## ADR-064: Configure bounded edge roles and activity presentation; use cached bookmark favicons

**Status:** Accepted for the project-owner request on 2026-08-23; Firefox 154
source review, implementation, and complete ordinary automation are complete;
the real Firefox visual, multi-window preference, favicon, and accessibility
matrix remains pending; ADR-074 supersedes the fixed paired-side roles and
bottom-as-sole-download-panel clauses while retaining favicons, lights, and
native-status styling

Revise the fixed-role clauses of ADR-026, ADR-029, ADR-030, ADR-043, and ADR-055
without revising their ownership, privacy, or fail-open rules. The top role
remains fixed. The two side roots must contain exactly one complete
tabs/address-launcher role and one complete bookmarks role; the only layouts are
`tabs-left` (default) and `tabs-right`. The bottom root remains the sole owned
download panel but may be disabled. A disabled bottom edge has no pointer or
keyboard reveal path, clears its focus/holds, remains disabled across global
suspension/re-enable cycles, and leaves Firefox's Downloads owner plus the
anonymous per-window bridge intact. Do not add a fifth surface, duplicate
feature controller, second trigger, private timer, or arbitrary geometry.

Persist this policy in one strict version-1
`fennevia.customize.panels` JSON preference under the existing 16 KiB cap and
`fennevia.customize.` observer. It contains only
`bottomDownloadsEnabled: boolean`, `sidePanelLayout`, and closed
`topProgressLight`/`bottomProgressLight` values of `loading`, `downloads`, or
`off`. Defaults are bottom enabled, tabs left, bookmarks right, loading on top,
and downloads on the bottom. Invalid or unknown fields fail safe to those
defaults. Side-role changes dismiss both side surfaces, restore focus, move the
native tab-menu hold if needed, and route each component, shortcut, context
action, toolbar action, and health target through the shared current role. The
preference contains no browsing-derived state.

Generalize ADR-043's two existing decorative roots rather than adding lights.
Each top/bottom light subscribes only to its selected existing adapter. `off`
renders no beam; `loading` uses the selected-navigation boolean and `downloads`
uses the already-anonymized aggregate. The 2 px, pointer-transparent,
aria-hidden, reduced-motion, forced-colors, collision, and zero-content-margin
contracts remain unchanged.

Extend ADR-029 bookmark snapshots with one optional `faviconUrl`. The Firefox
boundary converts the current private bookmark record's URL with
`Services.io.newURI()` and asks the existing Places cache through optional
`PlacesUtils.favicons.getFaviconForPage()` at a DPI-scaled preferred width
clamped to 16–64 px. Accept only base64 raster data URIs
(`avif`, `gif`, `jpeg`, `png`, ICO, or `webp`) up to 262,144 characters. SVG,
remote/chrome/resource/file URLs, malformed data, cache misses, and query errors
use ADR-060's packaged bookmark fallback and do not fail health. The frontend
assigns the value only through an image `src` property, sets no accessible
label, uses no-referrer policy, and clears the property on failure/disposal.
Subscribe to Firefox's fixed `favicon-changed` Places event but inspect only its
type; reduce it to the existing all-scope refresh so its page GUID, page URL,
and favicon URL never cross the bridge. No network fetch, cache write,
persistence, CSS URL, dataset, log value, or new process-global state is added.

Treat a bookmark row's middle button like the existing explicit new-tab action:
prevent default autoscroll on `mousedown`, then invoke the opaque bookmark ID
with the closed `new-tab` disposition on `auxclick`. Re-fetch, scheme rejection,
principal, and normal/private policy remain owned by the existing Places
boundary and Firefox. ADR-069 restores the previously selected tab after that
Places `new-tab` open so the current tab does not change.

Style Firefox's retained corner status owner only while Fennevia is active and
not suspended. Add one exact `#statuspanel-label` capsule rule using bounded
size, ellipsis, Firefox/Fennevia chrome color tokens, border, radius, and shadow,
plus one forced-colors override. Do not read or replace its text, URL, type,
mirroring, transition, visibility, pointer behavior, or native placement. This
raises the exact NativeUi stylesheet health contract from seven to nine parsed
top-level rules. Partial/mutated CSS still suspends first and fails open;
clearing `data-fennevia-active` restores Firefox styling immediately.

**Reasoning:** Firefox 154's
[`nsIFaviconService.idl`](https://github.com/mozilla-firefox/firefox/blob/032a9fc1ac0cc3209f7c142744ba2e40847c8086/toolkit/components/places/nsIFaviconService.idl)
exposes an asynchronous cached page/root-domain icon query with a preferred
width and bounded in-memory data. Its
[`NewTabUtils.sys.mjs`](https://github.com/mozilla-firefox/firefox/blob/032a9fc1ac0cc3209f7c142744ba2e40847c8086/toolkit/modules/NewTabUtils.sys.mjs)
uses `Services.io.newURI()`, DPI-aware width, and the same cache API; Fennevia
selects a narrower no-network/data-only boundary. Current
[`PlacesEvent.webidl`](https://github.com/mozilla-firefox/firefox/blob/032a9fc1ac0cc3209f7c142744ba2e40847c8086/dom/chrome-webidl/PlacesEvent.webidl)
defines `favicon-changed`, whose sensitive fields Fennevia deliberately drops.
Firefox 154
[`content-area.css`](https://github.com/mozilla-firefox/firefox/blob/032a9fc1ac0cc3209f7c142744ba2e40847c8086/browser/themes/shared/tabbrowser/content-area.css)
keeps `#statuspanel` as the pointer-transparent, mirrored, visibility-owning
corner container and styles `#statuspanel-label`; changing only the active label
presentation preserves that owner. Exact source evidence, alternatives,
privacy review, implementation bounds, validation, and remaining real-browser
rows are recorded in
`docs/research/firefox-154-configurable-panels-bookmark-favicons-status.md`.

## ADR-065: Preserve pointer intent across tab mutations and native window dragging

**Status:** Accepted for the project-owner correction on 2026-08-23; partially
superseded by ADR-066 for action-hold ordering, click-only drag candidates, the
explicit container element, and native-class fallback; Firefox 154 source
review and focused automation are complete; the real Firefox interaction,
theme, window-state, second-window, and private-window matrix remains pending

Supersede ADR-037's rule that native window-drag start releases every edge
pointer hold. Extend the existing shared edge controller with one transient,
validated source edge for the current drag. Starting a drag keeps that source
pointer-held, releases pointer holds on the other roots, and continues to reject
new cross-edge pointer reveal. Pointer-out and window-level release noise for
the source cannot clear it while Firefox owns the Windows move loop. The
synthesized mouse-up or existing pointer fallback ends only the drag lock; the
source remains visible until an actual later pointer exit enters the one shared
delayed-hide path. Window blur, suppression, disable, and disposal still clear
state deterministically. Do not add a private timer, trigger, observer, or
window-global flag, and do not suppress keyboard, focus, popup, or programmatic
holds.

Treat pointer tab activation as a different focus modality from keyboard or
touch activation. Capture only the action's transient viewport point and owned
control, invoke the existing typed tab action, wait for the Svelte mutation,
and hit-test the currently configured tab panel. If the pointer remains inside,
reacquire its shared pointer hold. Remove focus only from the pointer-activated
control and release any stale surface focus/keyboard hold only after checking
that no surviving owned surface control is focused. Pointer close therefore
does not focus the next row merely to keep the panel visible, while keyboard
close retains deterministic roving-focus recovery. No coordinates or focus
identity cross the frontend boundary, enter state snapshots, persist, or enter
diagnostics.

Render the existing closed container-color enum as a dedicated positioned
pseudo-element at logical inline start. Each known color supplies only one
project variable; the indicator no longer competes with the row's drag shadow,
and forced-colors mode replaces the fill with `Highlight`. Keep the existing
bounded container label and private-window omission. No new Firefox field,
identity lookup, color value, runtime asset, or data flow is introduced.

**Reasoning:** Local source inspection found three direct lifecycle conflicts:
pointer close always invoked keyboard-style focus recovery, pointer select had
no post-mutation pointer reconciliation, and `setWindowDragActive(true)` cleared
the source hold itself. The container value already reached the owned row, but
its only visual shared the row's `box-shadow` property with drag presentation.
Firefox 154's
[`ContextualIdentityService.sys.mjs`](https://github.com/mozilla-firefox/firefox/blob/032a9fc1ac0cc3209f7c142744ba2e40847c8086/toolkit/components/contextualidentity/ContextualIdentityService.sys.mjs)
remains the source for the closed public identity colors, while its
[`tabs.css`](https://github.com/mozilla-firefox/firefox/blob/032a9fc1ac0cc3209f7c142744ba2e40847c8086/browser/themes/shared/tabbrowser/tabs.css)
confirms that native Firefox also gives identity presentation an independent
positioned layer. Fennevia independently uses its own XHTML structure, logical
geometry, selectors, and color tokens; no Firefox or compatibility-canary code
is copied. Firefox's Windows drag event and synthesized release remain the
pinned owners already documented by ADR-037. Exact evidence, current canary
checks, privacy review, validation, and pending real-browser rows are recorded
in `docs/research/firefox-154-tabbar-interaction-follow-up.md`.

## ADR-066: Reconcile shell click candidates and make fallback visuals exclusive

**Status:** Accepted for the project-owner follow-up on 2026-08-23; partially
superseded by ADR-067 for post-select hit testing and null-`relatedTarget`
window-leave classification; Firefox 154 source review, focused automation, and
complete ordinary automation are complete; the real Firefox interaction/visual
matrix remains pending

Refine ADR-065 without changing the #31 shared edge owner. A neutral primary
press on owned top/side/bottom chrome starts a transient drag candidate and
captures only finite pointer and window screen coordinates. A changed window
position or Euclidean pointer displacement of at least 4 CSS px confirms
movement. Ending a confirmed drag clears only the drag lock, preserving the
source pointer hold through Firefox's native move loop until a later real
pointer exit enters the one shared hide timer. Ending a stationary or
sub-threshold candidate clears the lock and explicitly releases that source
through the existing inside-window delay. Cancellation remains conservative;
blur, suppression, disable, and disposal retain their deterministic cleanup.
Do not add a private timer, edge trigger, observer, or window-global flag.

Acquire the configured tab edge's pointer hold synchronously before a
mouse-origin select or close mutates native/Svelte state. After one DOM tick,
hit-test the current panel and explicitly retain or release that same hold.
Treat a zero-detail click as keyboard-origin only when its viewport coordinates
are also zero; Firefox chrome can report a physical click with zero detail but
real coordinates. Pointer-origin focus cleanup and keyboard/touch roving-focus
recovery remain separate. No pointer coordinate crosses the frontend boundary,
enters a snapshot, persists, or appears in diagnostics.

Render container color in one explicit aria-hidden project-owned span rather
than a pseudo-element. Read a positive native `tab.userContextId` first and
retain the `usercontextid` attribute as a compatibility fallback. The optional
`ContextualIdentityService` remains the primary bounded public label/color
source. If that import or lookup is unavailable, accept only one class from the
existing closed `identity-color-*` enum already placed on the native tab and
emit its color with the generic bounded “Container” label. Missing IDs/classes,
unknown colors, and private windows still omit container state and never fail
activation. Native DOM/class objects remain inside `src/firefox/`.

For tab and bookmark favicons, keep each property-assigned image hidden while
its current source is loading. Unhide it only from `load`; hide it and remove
`src` on `error` or disposal. Place the packaged fallback as the immediately
following sibling and hide that fallback only while the image is not hidden.
Exactly one visual layer therefore paints for success, loading, failure, source
replacement, and teardown. Existing URL/data allowlists, no-referrer policy,
and no-network/cache-only boundaries remain unchanged.

**Reasoning:** The merged first correction still allowed four local lifecycle
gaps. Its tab action acquired the pointer hold only after native/Svelte
mutation, so the panel could disappear before the post-render hit test. Firefox
chrome physical clicks can have zero `detail`, causing them to take the
keyboard branch. A neutral press entered drag lock on mouse-down, but a
click-only release had no source-hold release path. Finally, both favicon and
fallback were independently positioned and visible after a successful load,
and the container presentation still depended on both an optional identity
module and a pseudo-element. Explicit lifecycle transitions remove those
ambiguities while retaining the established controller and bridge.

Firefox 154
[`tab.js`](https://github.com/mozilla-firefox/firefox/blob/032a9fc1ac0cc3209f7c142744ba2e40847c8086/browser/components/tabbrowser/content/tab.js)
exposes `userContextId`, while
[`ContextualIdentityService.sys.mjs`](https://github.com/mozilla-firefox/firefox/blob/032a9fc1ac0cc3209f7c142744ba2e40847c8086/toolkit/components/contextualidentity/ContextualIdentityService.sys.mjs)
owns the closed identity colors and native `identity-color-*` class assignment.
Fennevia reads only those bounded current-tab properties and independently
authors its XHTML/CSS. Exact report evidence, rejected alternatives, privacy
review, validation, and pending real-browser rows are recorded in
`docs/research/firefox-154-shell-interaction-second-follow-up.md`.

## ADR-067: Keep pointer-origin tab select held until a geometric pointer exit

ADR-089 narrows the null-destination geometry exception below to active windows.

**Status:** Accepted for the project-owner correction on 2026-08-23; Firefox 154
source review and focused automation are the required gate; the real Firefox
select/hide, new-tab highlight, second-window, and private-window matrix remains
pending

Refine ADR-066 without adding a second hide timer, edge trigger, or
window-global flag. Pointer-origin tab select still acquires the configured
edge's shared pointer hold before `gBrowser.selectedTab` mutates. After one
Svelte tick it reasserts that hold and never releases from the select
reconciliation path. Close still uses a post-render geometric panel hit test
(`getBoundingClientRect`) rather than `elementFromPoint` to retain or release
the same hold. Pointer-origin restore blurs any remaining owned surface
control so a leftover focus hold cannot pin the panel, then drops the stale
focus/keyboard hold.

A surface or window `pointerout` with `relatedTarget === null` is a window leave
only when the event coordinates are outside the window viewport or outside every
visible owned edge panel. Coordinates still inside both the viewport and a
visible panel are chrome-to-content or mutation noise and must not clear the
pointer hold. A non-null `relatedTarget` is an in-window leave even when those
coordinates remain on the panel edge, because a real `pointerout` reports the
last point inside the element. Applying the same geometry skip to every
in-panel `pointerout` blocked auto-hide. Negative `clientX`/`clientY` at a
flush panel edge is a real window leave: the panel border box can still contain
that point, so the skip also requires the point to remain inside
`window.innerWidth`/`innerHeight`. Pointer-origin restore blurs any remaining
owned surface control so a leftover `focus-held` state cannot outrank a later
pointer leave. Window `blur` still uses the shared window-leave delay only when
this Firefox chrome window is no longer OS-active
(`Services.focus.activeWindow` is not this window). Focusing the selected
chrome `<browser>` after a tab select keeps this window active and must not
clear the pointer hold. Pointer-origin tab drag reasserts the shared pointer
hold on every `dragover` while the pointer remains in the tab list, blurs
leftover surface focus, and does not trust `dragend` client coordinates. After
a source drag it reasserts that hold, including one Svelte tick later, so a
trailing post-drag `pointerout` cannot hide the panel. New-tab highlight and
its explicit programmatic reveal stay coupled at 500 ms.

**Reasoning:** ADR-066's `elementFromPoint` restore and the null-`relatedTarget`
window-leave rule treated Firefox tab-select focus handoff as an exit. The
clicked tab row does not leave the pointer, so releasing that hold hid the
panel while the mouse was still inside it. Geometric bounds, an explicit
select-path retain, viewport-gated null-`relatedTarget` classification, and
OS-active window `blur` filtering remove those false exits without pinning the
panel on focus or blocking a real leave at a flush panel edge.
Exact report evidence, rejected alternatives, privacy review, validation, and
pending real-browser rows are recorded in
`docs/research/firefox-154-tab-select-pointer-hold.md`.

## ADR-068: Optional compact chrome window; drop persistent bookmark hint; tab the customize drawer

**Status:** Accepted for the project-owner request on 2026-08-24; implementation
and ordinary automation are complete; the real Firefox compact-window,
bookmarks-status, and tabbed-drawer matrices remain pending

Firefox chrome
[`browser.css`](https://github.com/mozilla-firefox/firefox/blob/032a9fc1ac0cc3209f7c142744ba2e40847c8086/browser/base/content/browser.css)
sets `:root` `min-width`/`min-height` and a larger
`:root:not([chromehidden~="toolbar"])` `min-width` so caption buttons and
toolbar chrome do not clip. That floor is independent of Fennevia's
content-only layout. Owners who want a smaller window than that chrome floor
may opt in.

Extend ADR-064's closed version-1 `fennevia.customize.panels` object with one
additional boolean, `allowCompactWindow`, default false. Missing keys still
merge documented defaults; unknown keys still fail the object. The preference
still contains no browsing-derived state, CSS, URL, or arbitrary geometry.

When the boolean is true and NativeUi is active and not suspended, NativeUi
sets `data-fennevia-compact-window` on `:root#main-window`. The existing
project stylesheet includes one additional top-level rule:

```css
:root#main-window[data-fennevia-active][data-fennevia-compact-window]:not(
    [data-fennevia-native-ui-suspended]
  ) {
  min-width: 0 !important;
  min-height: 0 !important;
}
```

This raises the exact NativeUi stylesheet health contract from nine to ten
parsed top-level rules. Compact-window is not a required health capability: a
false value, a suspended or failed window, and disposal all clear the
attribute and restore Firefox's chrome floor immediately. The operating-system
window floor remains. Caption buttons and some chrome may clip; the customize
help text states that.

The bookmarks panel no longer uses a persistent Ctrl/Command+Enter hint in
its status row (`data-fennevia-bookmark-status`). That row remains a health
target and still reports actual notices (stale, unsupported, open-failed, or
a local message). Empty status occupies no layout. Every edge, including
bookmarks, still honors `shortcutHintDuration` for the `.fennevia-edge-panel__footer`
`<kbd>` shortcut tip; zero omits that footer everywhere.

The customize drawer uses one `tablist` with four tabs: widgets, panels,
interaction, and appearance. `CustomizePanel.svelte` remains wiring. Tablist
implementation lives in `features/customize/CustomizeTabList.svelte`.
Arrow/Home/End move tabs. Each tabpanel scrolls; the dialog itself does not
become a single stacked form. Footer reset-layout and status remain on every
tab.

**Reasoning:** The chrome min-size is a Firefox layout floor, not a Fennevia
health invariant. An opt-in, active-only CSS override is the minimum change
that preserves fail-open. The persistent bookmarks Ctrl/Command+Enter status
copy was a nonessential hint, not an access path; actual notices still use the
status row, and edge `<kbd>` tips remain on every surface. Splitting the
drawer keeps composition hosts as wiring and prevents the settings form from
growing into one scrolling catch-all.

## ADR-069: Keep current tab on auxiliary pointer actions; blur top navigation after activate

**Status:** Accepted for the project-owner correction on 2026-08-24; Firefox 154
runtime evidence and focused automation are the required gate; the real Firefox
middle-click, bookmark-background, top-auto-hide, second-window, and
private-window matrix remains pending

Refine ADR-064 and ADR-067 without adding a second hide timer, edge trigger, or
window-global flag. Firefox chrome dispatches both `click` and `auxclick` for
one physical middle button press. The tab row's primary `click` path must ignore
non-primary buttons so middle-click close does not first select that tab. The
item `auxclick` path remains the only middle-button close.

The 2026-09-06 owner refinement excludes the row's pin/unpin and audio buttons
from that middle-button path. Each action button's `click` ignores non-primary
buttons. Item `auxclick` ignores targets inside other action buttons, including
nested icons, but permits the close button so its middle click closes once.
Primary and keyboard button activation remain available; middle-clicking the
tab body still closes it, and ADR-070's explicit New Tab middle-click remains
unchanged. This uses existing project-owned event handlers and introduces no
Firefox internal dependency or additional listener.

Places `openNodeIn(..., "tab")` still owns URL security, trusted-link principal
behavior, and private targeting. Its `inBackground` value follows
`browser.tabs.loadBookmarksInBackground` (default false), which selects the new
tab. After a Fennevia `new-tab` open, restore the previously selected native tab
through `gBrowser.selectedTab` when Places changed it. Do not invent
`loadURI`, a custom principal, or a second Places opener. Missing `selectedTab`
skips restore rather than failing the open.

Primary and middle-button activation of the top Back/Forward/Reload/Home
controls blurs the activated project-owned button so a leftover `focus-held`
state cannot pin the top surface after the pointer leaves. Pointer hold while
the pointer remains inside the panel is unchanged. Do not call `dismiss()` from
those navigation clicks.

**Reasoning:** Runtime logs on Firefox 154 showed a middle-click tab close
sequence of `click` (`button: 1`) → `selectTab` (`targetWasSelected: false`) →
`auxclick` → `closeTab` (`closingSelected: true`), a bookmark `new-tab` open
with `changed: true` while the primary `click` was correctly ignored, and top
navigation clicks leaving `phase: "focus-held"` with `hasFocus: true` after
pointer hold had already cleared. Primary-button-only select, post-open
selection restore, and activate-then-blur reuse the existing tab/bookmark/top
owners.

## ADR-070: Middle-click New Tab inserts a related tab after the current tab

**Status:** Accepted; Firefox 153/154 source-backed; real Firefox matrix remains
`not run`

Keep the configured tab strip's New Tab control on the existing `tabs.open()` /
`gBrowser.addTrustedTab(BROWSER_NEW_TAB_URL)` path. Do not route that button
through `BrowserCommands.openTab`. Left click continues to omit
`relatedToCurrent`, so Firefox appends at the default end of the strip.

Middle-click and Ctrl/Command-click copy only `button` and modifier booleans in
the Svelte host. The bridge then passes a fresh writable `{ inBackground,
relatedToCurrent: true }` record. `addTab` remains the owner of
`browser.tabs.insertRelatedAfterCurrent` / `insertAfterCurrent`, the related-tab
map, and container inheritance. Shift plus that related gesture sets
`inBackground: true` to match `whereToOpenLink`'s `tabshifted` result. Primary
`click` ignores non-primary buttons so chrome's `click`+`auxclick` pair cannot
open two tabs. Middle `mousedown` still prevents autoscroll. No `MouseEvent`,
URL, or tab index crosses the public contract.

Windows-first development does not implement Linux
`browser.tabs.searchclipboardfor.middleclick`. Empty tab-list middle-click and
unconditional `insertAfterCurrent` for ordinary left-click New Tab stay out of
scope.

**Reasoning:** Firefox 153 `BrowserCommands.openTab` already sets
`relatedToCurrent` for accel-click and middle-click, while `addTab` performs the
insertion. Fennevia's New Tab control already used `addTrustedTab` so it could
return an opaque tab ID for focus and highlight. Extending that same writable
options record is the minimum change that restores native related placement
without adding a second new-tab owner or inventing an insertion index.

## ADR-071: Drive Firefox-owned tab multi-select from the vertical strip

**Status:** Accepted; Firefox 153/154 source-backed; real Firefox matrix remains
`not run`

Keep `gBrowser` as the only owner of tab multi-select. The Fennevia strip
forwards Accel-click, Shift-click, and keep-multi activate to
`addToMultiSelectedTabs` / `removeFromMultiSelectedTabs` /
`addRangeToMultiSelectedTabs` / `lockClearMultiSelectionOnce` plus
`selectedTab`. Snapshot `multiselected` from the native attribute and
reconcile on `TabMultiSelect`. Do not keep a second selected-id set in Svelte.

Accel (Ctrl on Windows, Command on macOS) toggles a non-active tab without
activating it. Accel on the active tab with no multi-select is a no-op. Shift
selects the `visibleTabs` range from `lastMultiSelectedTab`. A plain click
activates and clears. A plain click on an already multi-selected background
tab activates that tab and keeps the set. Apply Accel/Shift on pointerdown so
a following drag already has the native set.

When the drag handle is `multiselected`, capture same-pinned `selectedTabs` at
`beginDrag` and move/adopt/detach that list. Cross-window adopt moves
non-selected tabs first and the selected tab last. Detach of more than one tab
uses `replaceTabsWithWindow`. Row close, mute, and pin call
`removeMultiSelectedTabs`, `toggleMuteAudioOnMultiSelectedTabs`, and
`pinMultiSelectedTabs` / `unpinMultiSelectedTabs` when the row is
`multiselected`. `Ctrl+Shift+Arrow` moves that same-pinned set as a block.

The owned vertical strip may collapse non-handle moving rows while the pointer
is down so the group follows as one stacked row, then native move/adopt expands
the set on drop. That collapse is presentation only: it does not regroup tabs
at drag start and does not change the captured native set.

Shift+Arrow range and Accel+Space toggle are Fennevia accessibility extensions
of the same native methods. They are not claimed as Firefox tab-strip
shortcuts. Tab groups, split view, and workspaces remain out of scope.

**Reasoning:** `#tabContextMenu` already branches on `contextTab.multiselected`.
Reimplementing Close Tabs / Bookmark Tabs / Mute Tabs in Svelte would violate
ADR-041. Capturing `movingTabs` at drag start matches Firefox `tabs.js`
dragstart and avoids a drop-time reread if the set changes. Opaque tab IDs and
an integer `count` are the only drag metadata that leave the privileged
boundary.

## ADR-072: Normalize tab-drop boundaries and enlarge owned edge targets

**Status:** Accepted by direct owner request; Firefox 153/154 source contract
unchanged; real Firefox matrix remains `not run`

Treat a same-window drop index as the final strip position selected by the
owned spatial preview. Before passing it to the existing block-move helper,
convert a downward move back to the pre-removal native insertion boundary by
adding one. Apply that conversion regardless of whether the captured move set
contains one tab or multiple tabs. The block helper then removes every moving
tab conceptually and inserts the ordered set once. A same-window drag is
consumed only after the complete native `openTabs` identity order matches the
computed order; a silent or partial `moveTabTo` result is a typed rejected move.

Reject non-finite pointer, list-bound, and row-midpoint geometry. Within the
project-owned tab list, normalize the first and last 32 CSS pixels to the
respective list boundary, capped at half the list height for short lists. The
owned strip wrapper, including its gap and New Tab region, is also a drop zone;
coordinates above or below the scrollable list clamp to the first or last
valid position. This adds no permanent layout, native DOM mutation, second edge
trigger, timer, drag payload field, or privileged value in Svelte. The existing
`Ctrl+Shift+ArrowUp/Down` route remains the non-drag alternative.

**Reasoning:** Issue #109's multi-select change added the required downward
insertion-boundary compensation only for move sets larger than one. A focused
regression test showed a single first tab dropped at final index 1 remaining at
index 0. The unified conversion fixes that asymmetry while retaining the
already-correct block behavior. Enlarging only the owned hit-test zones makes
the visually narrow ends easier to reach without reserving content space or
changing Firefox's native drag ownership. See
`docs/research/codebase-robustness-audit-2026-08-24.md`.

## ADR-073: Separate pinned tabs from regular-tab scrolling

**Status:** Accepted by direct owner request on 2026-08-24; Firefox 154
source-backed; implementation and ordinary automation are complete; real
Firefox matrix remains `not run`

Supersede ADR-041 only where it requires one flat scrolling list. Retain one
project-owned ARIA tablist and the existing full-width tab row, direct sibling
pin/mute/close controls, roving focus, opaque bridge IDs, native snapshot
order, shared configured-edge controller, and native menu handoff.

Within that tablist, derive two keyed presentation collections from the
existing ordered snapshots. Pinned rows occupy a conditional labelled section
above a visual divider. The section is absent when no tab is pinned, is capped
at 34 viewport-height percent or 190 CSS pixels, and owns its overflow. Regular
rows fill a second independent scroller below it. Stable scrollbar gutters keep
row width from changing as either partition begins to overflow. New Tab remains
outside both scrollers and therefore remains reachable.

Pin and unpin continue to call the existing bridge action; the keyed row moves
between partitions after Firefox publishes its native order, and the existing
post-mutation focus path follows it. Drag hit testing still clamps to the
source tab's pinned state. Captured geometry records each partition's scroll
position separately so scrolling one collection cannot offset the other one's
midpoints or marker. Same-window, cross-window, grouped, keyboard, content-end,
and fail-open paths retain ADR-062/ADR-063/ADR-071/ADR-072 ownership.

Firefox 154's release-pinned source shows a distinct
[`#pinned-tabs-container`](https://github.com/mozilla-firefox/firefox/blob/032a9fc1ac0cc3209f7c142744ba2e40847c8086/browser/base/content/navigator-toolbox.inc.xhtml)
before its regular arrowscrollbox, and
[`tabs.css`](https://github.com/mozilla-firefox/firefox/blob/032a9fc1ac0cc3209f7c142744ba2e40847c8086/browser/themes/shared/tabbrowser/tabs.css)
gives that container independent bounded layout. Those files establish the
separate-region behavior only. Fennevia does not query, style, move, mount into,
or copy the native container, splitter, grid, selectors, dimensions, or
icon-only composition.

**Reasoning:** A sticky subgroup inside one scroller would still couple pinned
visibility and drag geometry to regular-tab overflow. Copying Firefox's compact
icon grid would hide titles and make direct unpin/mute/close access dependent
on hover or a menu. Two bounded project-owned regions provide the requested
Firefox-like persistence while preserving Fennevia's established accessible
row controls and fail-open boundary. The change introduces no Firefox symbol
dependency, bridge field, browsing-data flow, native DOM mutation, edge
trigger, timer, persistence, network request, dependency, or shipped external
asset. Evidence and rejected alternatives are recorded in
`docs/research/firefox-154-pinned-tabs-area.md`.

## ADR-074: Compose every edge from bounded widgets, flows, and wrappers

**Status:** Accepted by direct project-owner request on 2026-08-25;
implementation and ordinary automated coverage are complete; the real Firefox
layout, accessibility, popup, caption, multi-window, and recovery matrix
remains `not run`; its contextual in-node control presentation is superseded
by ADR-076

Keep ADR-026's one zero-layout frame, four independently owned edge hosts, one
shared reveal/collision/focus/popup/window-drag controller, and one disposer per
root. Supersede only their fixed child composition. Each edge now renders one
strict version-2 layout tree whose nodes are project/Firefox widget instances,
bounded Row/Column containers, or one-child Center/Expanded/Padding wrappers.
Top and Bottom roots default to a row axis;
Left and Right roots default to a column axis. A nested container explicitly
overrides that axis for its descendants. Tabs, Bookmarks, Downloads status,
the non-editable address launcher, navigation and Firefox handoffs, Trust,
window controls, the private indicator, and Customize are project widget
definitions rather than hard-coded edge children. Feature adapters and popup
owners remain single per-window owners; moving a widget changes presentation,
not Firefox state ownership.

The four root axes are fixed base flows rather than removable palette nodes.
To preserve existing version-2 paths without rewriting preferences on read, a
sole root-level Row/Column whose direction matches its edge is promoted to the
compatibility base at render time: its children remain editable and droppable,
but the redundant outer node has no dashed chrome, drag handle, axis toggle,
remove action, or move-out path. Root-padding drops are redirected into it.
Only additional nested Row/Column nodes retain ordinary widget chrome. Empty
roots remain full-size drop targets while their visible empty-state affordance
is compact and centered.

Row and Column follow Flutter's documented Flex defaults: the flow occupies
the bounded space it receives, ordinary children keep their natural main-axis
size in DOM order from start, and children center on the cross axis. Only an
explicit Expanded wrapper claims remaining main-axis space. Center fills
bounded dimensions and centers its child; Padding applies one existing spacing
token. Each wrapper permits zero or one child, inherits the nearest flow axis,
and counts toward the same nesting bound. This behavior follows the official
[Row](https://api.flutter.dev/flutter/widgets/Row-class.html),
[Column](https://api.flutter.dev/flutter/widgets/Column-class.html),
[Expanded](https://api.flutter.dev/flutter/widgets/Expanded-class.html), and
[Center](https://api.flutter.dev/flutter/widgets/Center-class.html) contracts.

Persist only a closed tree with four fixed roots, layout-local
`layout-<positive integer>` instance ids, fixed project ids, privileged Firefox
widget ids, `row`/`column`, `center`/`expanded`/`padding`, and
`separator`/`spacer`/`spring`. Bound nesting to three levels below an edge,
direct children to 48, wrapper children to one, total nodes to 128, adopted
Firefox ids to 64, and the existing preference to 16 KiB. Reject unknown keys,
cycles, invalid paths, repeated instance ids, over-capacity wrappers, and
out-of-bound trees. Valid version-1 layouts migrate in memory around their
explicit four-zone order and are written as version 2 only after an edit;
malformed state fails safe to the default rather than becoming a health
substitute.

Use a dedicated deterministic version-2 default instead of treating an absent
layout preference as a live version-1 Firefox nav-bar mirror. Top directly
contains navigation, Trust, `Expanded(Address launcher)`, Firefox handoffs,
Customize, private state, and window controls. The configured tabs-side Column
contains New Tab and `Expanded(Tabs)`; the other side contains
`Expanded(Bookmarks)`; Bottom contains
`Expanded(Center(Downloads status))`. Profile-specific Firefox built-ins,
extension actions, spacers, and springs remain palette candidates. Fresh,
malformed-fallback, and Reset states use this tree; a valid saved version-2
tree is never silently replaced.

**Later default-composition decision:** ADR-084 supersedes only the explicit
fresh/reset/fallback tree above after the project owner supplied direct layout
evidence. ADR-074's version-2 schema, ownership, migration, validation, and
saved-layout preservation contracts remain in force.

Expose a profile-local `allowMultiplePlacements` switch, default false. When
enabled, stateless project actions and Firefox toolbar mirrors may have more
than one project-rendered instance while resolving the same current per-window
owner; Fennevia never clones or reparents the native node or panel. An adopted
Firefox widget returns to its original area only after its final Fennevia
instance is removed. Tabs, Bookmarks, Downloads status, the address launcher,
private indicator, and Customize remain singleton because each owns unique
focus, feature, or semantic state. Row, Column, Center, Expanded, Padding,
Separator, Space, and Flexible space are structural and always remain
repeatable, independent of the switch.
Turning duplication off is rejected while incompatible duplicate instances
remain.

Require at least one Customize widget in every valid layout and require one of
its instances to be in an enabled edge. Customize remains singleton under the
current policy, but it may move to any edge. Removing the last instance or
disabling the optional edge that contains it is a bounded invalid edit. Closing
the shared top-host drawer reveals and restores focus to the surviving
instance's actual edge. Top has no enabled preference and cannot be disabled;
Left, Right, and Bottom have independent booleans. An optional empty edge is
runtime-disabled in ordinary browsing without discarding its saved tree. While
customize mode is open, every preference-enabled empty optional edge is
re-enabled, popup-held, and rendered as a labelled pointer-drop and keyboard-
add target; a preference-disabled edge remains absent until the user enables
it. The old `bottomDownloadsEnabled` field migrates to
`bottomPanelEnabled`; missing Left and Right values default enabled. Downloads
status is a movable singleton and does not determine whether Bottom exists.

Expose **Clean all panels** as a separate destructive operation, not an alias
for Reset layout. It requires a project-owned accessible confirmation alert.
Cancel sends no edit. Confirm atomically restores every adopted Firefox widget,
empties all four trees, and creates exactly one Customize instance in Top while
preserving panel enablement, light, compact-window, appearance, interaction,
and duplicate-placement settings. Enabled empty optional edges therefore
remain immediately available as customize targets after the clean operation.

Use opaque palette tokens and layout instance ids in ordinary snapshots and
drag payloads. Nested add/move/remove operations cross the bridge as bounded
tree paths with a revision guard. The live editor exposes visible move-before,
move-after, move-into, move-out, remove, and container-axis controls in addition
to drag and Ctrl+axis reordering. Those per-node controls are visually hidden
at rest and appear only for the deepest hovered node or the node whose direct
control owns keyboard focus, keeping the recursive canvas legible without
removing any keyboard action. Every drop preview clears on a true panel/palette
exit and on drop, cancel, drag end, customize close, or component disposal, so
no completed or abandoned drag can retain its blue target outline. DOM order
remains visual and focus order.
Main feature widgets receive the nearest flow axis through any wrappers: Tabs changes its ARIA
orientation, keyboard direction, drag geometry, and overflow axis; Bookmarks
and Downloads change between bar and list presentation; other groups pack on
the same axis without rotated text. No container creates another Svelte root,
landmark, trigger, timer, popup owner, or browser observer.

In ordinary browsing mode, unoccupied project chrome is a window-drag region:
Space, Flexible space, Separator, empty Row/Column containers, empty wrapper
geometry, and gaps inside layout containers use Firefox's existing
`-moz-window-dragging` path and the shared ADR-065 candidate. Buttons, inputs,
selects, links, enabled focus targets, and other interactive descendants remain
explicit no-drag targets.
The complete composable layout is no-drag while Fennevia customize mode is
active so layout editing cannot move the OS window.
ADR-083 later subtracts only the narrow Top scrollbar hit band from that drag
region; it does not turn the composable root or the remaining panel into a
no-drag surface.

The layout preference may contain the already owner-approved privileged
Firefox widget ids, but ordinary frontend state, payloads, datasets, and logs
still receive no raw id, URL, title, download detail, or extension identity
beyond ADR-044/ADR-046's bounded in-memory presentation. Native security,
permission, extension, menu, translation, and download panels stay
Firefox-owned. Missing optional widgets remain unavailable; a missing required
adapter, malformed required layout, rendering exception, or failed health check
retains the existing native-visible fail-open behavior.

**Reasoning:** Flat edge zones could reorder accessory toolbar buttons but left
the primary browser interface hard-coded, so users could not build a vertical
topology, move Downloads status, or repeat safe controls such as window buttons
on Top and Left. A bounded recursive tree gives the requested composition
without arbitrary CSS/JSON execution or a second surface system. Definition-
versus-instance identity makes repeatability explicit, while singleton policy
preserves stateful feature ownership. The mandatory reachable Customize widget
prevents a valid saved layout from removing its own editor. Empty-space window
dragging preserves titlebar usability after flexible composition without making
interactive or editor regions draggable. Contextual node controls and complete
drag-feedback cleanup keep a deeply nested editor usable without making drag
the only editing path. Implementation and focused evidence are in
`plans/009-composable-widget-layout.md`,
`tests/customize-layout-v2.test.mjs`,
`tests/firefox-toolbar-widgets.test.mjs`,
`tests/toolbar-widget-drag.test.mjs`, and
`tests/frontend-build.test.mjs`.

## ADR-075: Projected customize editing and closed per-instance widget styles

**Status:** Accepted by direct project-owner request on 2026-08-25;
implementation and ordinary automated coverage are complete; the real Firefox
interaction matrix remains `not run`; the in-node compact action strip and
component-local selection ownership are superseded by ADR-076

Extend ADR-047/ADR-074's existing live editor rather than creating another
layout model or pointer engine. A placed node or palette tile uses one bounded,
pointer-relative drag image. The source node remains in its original location
as a subdued placeholder, while exactly one deepest accepted destination
renders an axis-aware projected slot at the eventual insertion index. Cache
the pre-preview sibling geometry for the active destination so inserting the
slot cannot move its own hit-test boundary. A single bounded
`requestAnimationFrame` loop scrolls the owned panel when the pointer enters a
48 CSS px edge band and stops on leave, drop, cancellation, customize close,
or disposal. Reduced motion removes insertion animation; forced colors keeps
the source, selection, and projected destination distinct.

Clicking or focusing a placed node selects that instance. The selected node
keeps one compact action strip available after pointer exit, while deepest
hover and direct control focus remain lightweight non-selection paths. Escape
clears node selection before the outer customize surface handles Escape.
Removing a selected node clears selection and restores focus to the nearest
surviving path. Destination announcements occur only when panel, parent path,
or insertion index changes, and completion is announced once after the
revision-guarded edit succeeds.

Add localized palette search over the already bounded visible label and four
closed categories: All, Fennevia, Firefox, and Layout. Search, selected
category, result count, active destination hint, editor selection, drag
geometry, and scroll velocity are component-local session state and are never
persisted. Click/Enter/Space addition and explicit keyboard node controls
remain available, so drag is still an enhancement rather than the only path.

Extend a version-2 project-item node with one optional per-instance `style`
id. This is an additive closed field, not arbitrary CSS. A central registry
maps a project widget id to ordered allowlisted variants and its default. The
initial variants are:

- Address launcher: `address-only` or `with-site-status`. The latter composes
  the existing Trust widget into one shared address capsule and delegates to
  the existing Firefox-owned site-information/protections owner.
- Tabs: `tabs-only` or `with-new-tab`. The latter renders the existing New Tab
  action after the final tab for either flow axis.

The setting belongs to the placed instance. Standalone Trust and New Tab
widgets remain available, and duplicate/singleton policy does not change.
Missing style fields resolve to the registry default. Explicit default values
are canonicalized away when persisted, preserving old version-2 JSON on read.
Unknown styles, styles assigned to an incompatible widget, non-item paths,
foreign paths, stale revisions, and extra keys are rejected. The ordinary
snapshot contains only the effective fixed style id; a selected eligible node
exposes a localized selector that sends the generic revision-guarded
`set-node-style` edit.

Drag `DataTransfer` remains an opaque palette token or layout-local instance
id. Preview labels, icons, geometry, style ids, Firefox widget ids, extension
identity, and browsing data are not added to the payload. Drag presentation is
derived locally from the already validated ordinary snapshot and rendered
only in project-owned XHTML. No native Firefox node is cloned, moved, or used
as a project drag preview.

**Reasoning:** An outline-only drop target did not show the resulting order,
and a large unfiltered palette plus transient hover controls made nested
layouts difficult to operate. A projected slot, stable selection, and local
discovery tools make the existing bounded tree legible without weakening its
keyboard or persistence contracts. Per-instance semantic variants cover
common compound controls without turning Fennevia into a CSS editor or
duplicating Firefox state owners. Implementation and focused evidence are in
`plans/010-customize-mode-drag-ux.md`,
`tests/customize-palette.test.mjs`,
`tests/layout-drag-preview.test.mjs`,
`tests/customize-layout-v2.test.mjs`,
`tests/firefox-toolbar-widgets.test.mjs`, and
`tests/frontend-build.test.mjs`.

## ADR-076: One session-wide floating widget inspector above customize surfaces

**Status:** Accepted by direct project-owner request and screenshot evidence on
2026-08-25; the 2026-08-27 drag-obstruction follow-up, implementation, and
ordinary automated coverage are complete; the real Firefox positioning,
drag-hit-testing, zoom, focus, and accessibility matrix remains `not run`

Replace ADR-074/ADR-075's action toolbar and Style selector inside every
selected layout node with exactly one non-modal floating widget inspector for
the complete per-window customize session. Extend the existing
`CustomizeSessionController` with one validated ephemeral
`selectedInstanceId`; opening, closing, or disposing the session clears it.
Clicking or focusing a different node replaces the selection across all four
Svelte edge roots. Every editable node paints a subtle blue boundary throughout
customize mode; the deepest pointer-hovered and selected nodes strengthen it,
while direct keyboard focus retains a separate visible ring. Each node keeps a
direct keyboard selector, so Row/Column measurement never includes action
controls or the Style field. Every boundary is absolutely painted inside the
node's existing border box; edit mode adds no border, padding, or minimum
dimension to the measured node.

Render the inspector once from the Top app root after the central Customize
workspace, not inside the selected edge panel. The Top root and inspector are
still project-owned XHTML inside the existing frame; this is not a portal into
Firefox-owned DOM and does not add a Svelte root, surface, popup owner, reveal
controller, or native-node reparent. Give it a documented project-overlay
stack level above the central workspace and project context menus so an edge
panel stacking context cannot cover it.

Resolve the selected node and its owning edge from the current validated
ordinary layout snapshot. A pure finite-geometry helper tries the edge's
content-facing side first, clamps to the visible viewport, treats the central
Customize workspace as a padded obstacle, and chooses another fitting side
before accepting overlap. Recompute after selection/revision changes,
descendant scrolling, window resize, selected/inspector/container resize, and
central-workspace resize. Every listener and `ResizeObserver` is installed only
while the inspector exists and is removed on unmount.

The 2026-08-27 owner follow-up makes that inspector yield during every active
project widget drag. It subscribes to the existing opaque toolbar-widget drag
lifecycle and keeps only a component-local boolean. While active, a
higher-specificity inspector state sets `pointer-events: none` before the next
drag target interaction and fades the positioned overlay to zero opacity. The
inspector stays mounted, the session selection remains intact, and the shared
terminal `null` signal restores it after drop, cancellation, drag end,
customize close, or disposal. No pointer coordinates, widget identities, DOM
nodes, or geometry enter shared or persisted state. The central palette stays
interactive because dropping a placed widget back there is the removal path.

The inspector contains one localized title/close action, compact
move-before/after/into/out, axis, and remove controls, plus a labelled
full-width Style selector only when the selected project widget has multiple
allowlisted variants. Enter from a selected node focuses its first available
action. Escape or the explicit close button clears selection before restoring
focus to the surviving node's programmatic outer anchor, never to the hidden
keyboard selector whose focus intentionally selects a node. Removal uses the
same non-selecting outer-anchor fallback at the nearest surviving path.
Delete/Backspace,
Ctrl+axis movement, precise drag/drop, focus visibility, reduced motion,
reduced transparency, and forced colors remain available.

Selection stores only an existing bounded layout-local instance id. Inspector
geometry, focus, announcement, and obstacle state stay component-local and are
never persisted, logged, transferred, copied, or sent across the privileged
bridge. No Firefox widget id, extension identity, URL, title, download detail,
native node, label, or style id is added to the session snapshot.

**Reasoning:** In-node toolbars changed layout size, covered compact widgets,
and forced labels/selectors into unusable wrapping on narrow vertical panels.
Rendering one editor inside the owning edge still left it trapped below the
central workspace's stacking context. A session-owned selection plus one
top-layer, obstacle-aware inspector provides progressive disclosure without
changing layout geometry or weakening keyboard access and privacy boundaries.
Yielding the already-mounted overlay through the existing drag lifecycle lets
the underlying recursive drop owner receive `dragover` and `drop` without
unmounting the inspector, clearing selection, or introducing a competing
pointer/drag coordinator.
The outer anchor and paint-only boundary are separate because using the hidden
selector as a dismissal focus target immediately reopened the inspector, while
using layout-participating borders/minimum sizes for editing changed the very
widget geometry being edited. An absolute overlay keeps every customize
boundary visible without changing that geometry.
Implementation and focused evidence are in
`plans/011-floating-widget-inspector.md`,
`tests/customize-session.test.mjs`,
`tests/widget-inspector-position.test.mjs`, and
`tests/frontend-build.test.mjs`.

## ADR-077: Configure edge concurrency and clearance without a second surface system

**Status:** Accepted by direct project-owner request on 2026-08-25;
implementation and focused automated coverage are complete; the real Firefox
four-mode, popup, focus, resize, multi-window, and horizontal-feature matrix
remains `not run`

Extend ADR-026's existing shared edge controller with one profile-local closed
mode rather than adding per-panel visibility owners. The four accepted values
are `single-dynamic`, `single-reserved`, `multiple-dynamic`, and
`multiple-reserved`. `multiple-dynamic` is the default and migration value, so
old profiles retain pointer exclusivity together with legitimate simultaneous
focus, keyboard, popup, and programmatic holds. The panel preference advances
to version 3; versions 1 and 2 migrate in memory, while unknown modes, keys, or
versions fail safe to the documented defaults.

In either single mode, an ordinary pointer, keyboard, focus, popup, or
programmatic reveal first dismisses every other dismissible edge through the
existing controller and existing focus-restoration subscriptions. An open
Firefox-owned popup hold remains authoritative and blocks a competing ordinary
reveal. Native popup-owner transitions may briefly retain both popup-held
anchors until Firefox reports the old popup closed; Fennevia does not clear a
Firefox-owned popup hold behind its owner. Switching from a multiple mode to a
single mode immediately converges on one visible edge, preferring a popup-held
edge and then the current active edge.

The existing 500 ms newly-opened-tab affordance uses the closed
`new-tab-highlight` programmatic reason. It may temporarily reveal whichever
edge contains Tabs beside the current edge in a single mode, does not dismiss
that edge, and expires through the existing per-surface programmatic timer.
No tab id, URL, title, active-edge state, visibility, or additional timer is
persisted.

Dynamic modes retain visibility-driven clearance. Reserved modes retain the
same one-way `Top > Left/Right > Bottom` priority but always reserve the Top
lane for both side panels and reserve each effectively enabled side lane for
Bottom. Effective enablement includes a preference-enabled empty customize
drop target and excludes an optional edge disabled for ordinary browsing.
The one frame carries the validated mode and fixed enabled-edge attributes;
the existing clearance custom properties perform layout. There is no content
margin, geometry observer, native selector, or second collision system.

Render Tabs, Bookmarks, and Downloads status through one common bounded,
axis-aware feature root. Tabs' summary and strip therefore form one composable
child. In Row orientation the summary remains intrinsic, tab partitions may
shrink and scroll, and the integrated New Tab action uses intrinsic width;
Column preserves the full-width trailing action and bounded vertical
partitions. Bookmarks, Downloads, and Address keep explicit zero minimums and
bounded overflow, while only an Expanded wrapper claims the parent flow's
remaining main-axis space.

**Reasoning:** Users need both exclusive and simultaneous edge workflows, and
some layouts should remain geometrically stable before neighboring panels are
revealed. Encoding those two independent choices in one closed four-value
setting makes the consequences explicit while preserving the one controller
and one collision contract. A single bounded feature root fixes horizontal
Tabs without changing feature ownership or making ordinary Row/Column children
Expanded. The preference contains only one fixed enum and introduces no new
browsing-data flow, Firefox symbol, dependency, network access, native-DOM
mutation, or activation-health requirement. Implementation and focused
evidence are in
`plans/013-configurable-panel-dodge-and-horizontal-features.md`,
`tests/edge-surfaces.test.mjs`, `tests/customize-model.test.mjs`,
`tests/firefox-toolbar-widgets.test.mjs`, `tests/tab-strip.test.mjs`, and
`tests/frontend-build.test.mjs`.

## ADR-078: Feature-first paired palette and an optional layout guide

**Status:** Accepted by direct project-owner request on 2026-08-26;
implementation and focused automated coverage are complete; the real Firefox
palette layout, text-scaling, forced-colors, and assistive-technology matrix
remains `not run`

Extend ADR-075's closed palette presentation with `feature` and
`feature-companion` kinds. The privileged controller assigns those kinds only
from fixed project widget ids and also publishes one closed semantic group for
each possible pair: Address launcher plus Trust, Tabs plus New Tab, Bookmarks
plus Show Bookmarks, and Download status plus Show Downloads. Both kinds map to
a new localized **Main features** category, which sorts before Fennevia,
Firefox, and Layout in the All view. A complete group receives a wide primary
slot and an adjacent compact companion slot. A primary-only filtered result
spans the row; a companion-only filtered result uses normal grid flow; and a
companion whose singleton primary is already placed is published as an
ordinary Fennevia entry with no group. DOM, visual, and keyboard order stay the
same, incomplete groups create no reserved holes, and already-placed singleton
entries remain absent rather than becoming fake or disabled duplicates.

Add an optional fifth **Guide** tab to the existing customize drawer. Static
localized project text explains each edge's fixed base flow, the Row, Column,
Center, Expanded, Padding, Space, Flexible space, and Separator widgets, the
four main-feature pairs, three deterministic layout recipes, precise drag
versus click/keyboard placement, the floating inspector, and Reset/Clean
recovery. Semantic headings, definitions, lists, text-equivalent CSS diagrams,
responsive reflow, and forced-colors treatment use the existing drawer and
tablist owners. The Guide adds no preference, first-run state, network content,
Firefox symbol, popup, overlay, timer, observer, surface, or Svelte root.

The ordinary snapshot exposes only the two fixed presentation kinds and one
closed `address`/`tabs`/`bookmarks`/`downloads` group needed to render the
palette; it still carries opaque palette tokens and bounded visible labels
rather than project or Firefox widget ids. Search, selected category, Guide tab
selection, and scroll state remain ephemeral.

**Reasoning:** The previous flat visual hierarchy made large stateful features
hard to find and separated common companion actions from the feature they
support. Users also had to infer wrapper behavior from short names while
editing a recursive layout. A closed feature-first order, visible pairing, and
skippable in-context guide improve recognition without changing placement,
persistence, privileged ownership, or the layout model. Implementation and
focused evidence are in
`plans/014-customize-palette-and-layout-guide.md`,
`tests/customize-palette.test.mjs`,
`tests/firefox-toolbar-widgets.test.mjs`,
`tests/toolbar-widgets-state.test.mjs`,
`tests/source-structure.test.mjs`, and
`tests/frontend-build.test.mjs`.

## ADR-079: Retry only the first completed empty zero-prefix Urlbar query

**Status:** Accepted from direct project-owner runtime evidence on 2026-08-26;
implementation and focused automated coverage are complete; a fresh Firefox
154 first-open zero-prefix run remains `not run`

Retain ADR-061's existing native input/context builder, shared provider manager,
ranking, result projection, and cancellation ownership. When the first eligible
zero-prefix query in a per-window bridge lifetime completes with no projected
result and remains the current context, immediately start the same empty query
one more time through that exact contract. Do not publish an intermediate empty
state. Mark the warm-up complete after the first eligible completion, whether
it yielded results or launched the retry; the retry cannot recursively retry.
A genuinely empty second attempt publishes the ordinary empty state.

The rule never applies to non-empty user text, a context that was replaced or
canceled, native handoff, failure, or disposal. It adds no timer, startup query,
observer, provider, engine, endpoint, preference, persistence, log field, or
frontend data shape. Both attempts remain Firefox-owned provider work, and
query text still never crosses the bridge.

**Reasoning:** The owner observed an empty first panel open followed by normal
zero-prefix suggestions on the second open. Firefox 154's Top Sites provider is
active only for empty queries and reads a lazily initialized site list whose
refresh can already be in progress. That source behavior is consistent with,
but does not by itself prove, the reported startup ordering. One bounded retry
mirrors the known-working second query while preserving the exact active-context
guards. A delay, hidden startup warm-up, Top Sites observer/import, broad retry,
or permanently hidden empty state would add timing, privacy, compatibility, or
feedback costs beyond the symptom. Source evidence, rejected alternatives, and
verification are in
`docs/research/firefox-154-first-zero-prefix-urlbar-query.md` and
`tests/firefox-urlbar-suggestions.test.mjs`.

## ADR-080: Reflow the four edge panels into a viewport-driven narrow mosaic

**Status:** Accepted by direct project-owner request on 2026-08-26;
implementation and focused automated coverage are complete; the real Firefox
default-floor/compact-window visual, interaction, accessibility, multi-window,
and recovery matrix remains `not run`

Keep the one ADR-026 frame, four edge roots, shared reveal controller, and
ADR-077 panel-dodge policy. At 560 CSS px and below, apply a CSS-only responsive
geometry whether or not ADR-068's `allowCompactWindow` option is enabled. This
first tier deliberately begins near Firefox's ordinary minimum-window range,
because retaining the native floor does not by itself leave every Fennevia
panel easy to use. At 360 CSS px and below, allow the lone-side sheet to use the
full available width and also tighten gaps plus Top/Bottom lane heights. The
viewport remains the source of responsive state; do not add a resize observer,
measurement loop, persisted width, or second compact setting.

In the narrow tier, Top owns one fixed-height inline lane and Bottom owns one
fixed-height full-available-width lane. In the ordinary narrow tier, a lone
visible side panel expands to
`min(320px, 100% - edge inset - 104px)`, preserving at least 104 CSS px of
opposite-side client area for pointer exit and delayed auto-hide. Only the
ultra-compact tier lets that lone side use the full available width.
Simultaneously visible Left and Right panels split the width with a real center
gap in both tiers. Dynamic modes derive those changes from existing visible-edge
attributes. Reserved modes use existing enabled-edge attributes to pre-split
both side lanes and reserve Bottom's block lane before reveal. When Bottom is
visible or reserved, each side ends above it. This is a narrow
presentation override, not a change to `Top > sides > Bottom` ownership,
hidden transforms, edge triggers, holds, dismissal, focus restoration, or zero
permanent browser-content geometry.

Top and Bottom keep their saved Row semantics and receive denser spacing,
bounded inline scrolling, overscroll containment, focus scroll margin, and
ordinary-mode proximity snap instead of hiding actions. Existing zero-minimum
feature roots remain authoritative. The redundant visible horizontal Tabs
heading collapses while its labelled count remains; horizontal Bookmark roots,
vertical Downloads, Bookmark context menus, and side shortcut hints fit inside
the narrower panel bounds. The customize drawer becomes a viewport-clamped
sheet between the active/reserved Top and Bottom lanes. At that width, exact
dragging may be visually obstructed by the sheet, so the existing destination
selector plus click/Enter/Space and keyboard path edits remain the reliable
placement routes.

**Reasoning:** A Firefox minimum-window constraint prevents still smaller OS
resizes but does not guarantee useful space for two side rails and a Bottom
panel. Gating all adaptation on `allowCompactWindow` would therefore leave the
ordinary narrow case unresolved. Making a side sheet full-width too early would
also remove the content target used by ordinary pointer exit and make auto-hide
needlessly difficult. One viewport-driven mosaic with a retained corridor
serves the ordinary case, while the second tier accepts a full-width side only
when the extra range made reachable by the opt-in leaves no useful alternative.
The change introduces no Firefox symbol, native DOM selector, privileged data,
dependency, network
access, timer, observer, surface, or health input. Implementation, security
review, manual checklist, and focused evidence are in
`plans/015-narrow-window-four-panel-ui-ux.md`,
`src/shell/styles/responsive-accessibility.css`, and
`tests/frontend-build.test.mjs`.

## ADR-081: Require detach intent and preserve child drag-event ownership

**Status:** Accepted from direct project-owner runtime evidence on 2026-08-26;
implementation and ordinary automated verification are complete. The owner
confirmed normal-window same-tabbar reorder, outside-window detach, and
cross-window transfer. The private-window and complete Browser Console release
matrix remains `not run`.

Retain ADR-063's marker-only transfer, same-window reorder, same-kind adoption,
source-content/external-application detach, normal/private isolation, existing
window drag-event routing, and Firefox-owned `replaceTabWithWindow` /
`replaceTabsWithWindow` actions. Capture one bounded source `dragstart` screen
point. An otherwise-unconsumed source `dragend` may detach only when its valid
terminal point is at least 16 CSS pixels from that origin; otherwise the
existing bridge call uses its `cancelled` option. The delta establishes intent
for the destructive detach action only. It is not a DOM or window hit test and
does not delay the HTML drag session used by reorder and adoption.

Composable-layout nodes own only a `dragstart` targeted at that exact node.
Their handler must return when `event.target !== event.currentTarget`, so a tab
or any other child widget can own an independent bubbling HTML drag session.
When Customize is closed, a layout node may still cancel its own attempted
layout drag, but it must never cancel a child feature's event.

Immediately before accepting a new physical tab drag, the privileged tabs
controller may cancel an already-active coordinator transfer only when the
same opaque window context owns it. ADR-063's single-active-transfer rejection
remains in force for a transfer owned by another window. This is a recovery
boundary for a missed terminal event; it does not add a post-detach tab set,
cooldown, or lock on later gestures.

Do not add an in-frame capture-phase terminal fallback. Runtime probing showed
that a queued fallback can run before the local Svelte drop handler and cancel
the source coordinator, making outside and cross-window transfer work while
same-window reorder fails. Local list/drop-zone handlers remain the sole owner
of in-frame tab drops. The temporary CSS caption-hit-test change was also
removed because the probe did not support it as a cause.

**Reasoning:** Firefox 154's native drag-end path suppresses detach near its tab
strip, while Fennevia previously detached every unconsumed non-Escape HTML
drag. A quick click with slight movement could therefore create a window even
without deliberate detach intent. Firefox returns a new window before startup
adopts the source tab, so the reported `linkedBrowser.currentURI` null-browser
stack is race-consistent, but it remains an unproven relationship.

The decisive Firefox 154.0.1 probe showed the tab component's `dragstart`
handler returning with a marker, `effectAllowed=move`, and
`defaultPrevented=false`, followed by the window bubble tail observing
`defaultPrevented=true`; no native `dragover`, `drop`, or `dragend` followed.
Code inspection then identified the composable-layout ancestor handler, which
called `preventDefault()` whenever Customize was closed. After restricting that
handler to its own event target, the native drag lifecycle, outside detach, and
cross-window transfer resumed. Removing the racing in-frame fallback then
restored successful local drop results across multiple indices. The owner
confirmed the complete normal-window behavior. Evidence, rejected hypotheses,
privacy constraints, and verification limits are recorded in
`docs/research/firefox-154-tab-detach-intent.md` and the focused tests.

## ADR-082: Separate compact and editable address values; give containers one tokenized padding preset

**Status:** Accepted from project-owner UX evidence on 2026-08-27. Firefox
153/154 source research and the complete ordinary automated gate are complete;
the real Firefox visual, selection, multi-window, private-window, and
accessibility matrix remains `not run`.

Keep the compact address launcher on the committed, potentially scheme-trimmed
`gURLBar.value`. Extend the existing required navigation boundary with the
public string `gURLBar.untrimmedValue`, copied as at most 4,096 code units into
ordinary `editableAddressValue`. While `pageproxystate` is valid, a newly
opened centered address panel initializes its selected, immediately focused
draft from that editable value. An already-active panel only refocuses and
preserves its draft. Invalid proxy state uses the current selected URI for both
projections, and the existing hidden initial/home/new-tab/private locations
remain empty.

Do not prepend `https://`, reconstruct a scheme from security state, or make
the compact launcher permanently verbose. Firefox 153 and 154 already retain
the full value before applying their own trimming policy and untrim it for
keyboard-focus editing paths. Reusing that value also preserves Firefox's
Reader Mode and other native display handling. Submission remains the bounded
native `gURLBar.value` plus `handleCommand()` route, so fixup, search,
principal, disposition, and telemetry policy stay Firefox-owned.

Add one closed effective content-padding value to Row/Column snapshots:
`none` or `standard`. Version-2 persistence stores only non-default
`"padding":"standard"`; missing or explicit `none` canonicalizes to no field,
and unknown keys/values remain invalid. A revision-guarded
`set-container-padding` edit is valid only for a container. The existing
session-wide inspector exposes one labelled selector for a selected Row or
Column, and `standard` renders exactly
`padding: var(--fennevia-space-2)`. This reuses the same spacing token as the
root flow, feature interiors, gaps, and Padding wrapper. The wrapper remains
available when padding should be an explicit structural node.

Reject free-form pixels, per-axis numbers, arbitrary CSS/classes, implicit
padding on every container, a second inspector, and a schema-version bump.
The closed additive field gives compact control groups an intentional way to
align with large feature-widget interiors while preserving existing layouts,
natural flow sizing, edit-boundary geometry, privacy constraints, and the
16 KiB preference bound.

The first 2026-08-27 spacing follow-up gave the composable address launcher
both inline and block margins. Later owner visual evidence supersedes only the
inline half: the selected layout already puts the launcher inside a
`standard`-padded Row, so another 4 px on each inline side double-insets the
capsule and makes it narrower than Tabs. The launcher now uses
`margin-inline: 0` and leaves that closed 8 px alignment responsibility to the
container. Left, Right, and Bottom retain the 4 px block margin; Top suppresses
that extra block margin because its responsive 48/52 px lane already provides
a 4–6 px root block inset. Every centered address-panel selector remains
unchanged.

**Reasoning:** The reported popup exposed the at-rest trimmed display string
even after entering the sole custom editing surface, while compact controls in
a Row could sit one spacing step outside the content edge of a larger widget.
Firefox's retained untrimmed value is a narrower and more accurate editing
authority than project URL reconstruction. A tokenized container option is
more discoverable for simple alignment than adding a Padding wrapper solely
for that effect, without turning Fennevia into a free-form layout/CSS editor.
Implementation and evidence are in
`plans/016-urlbar-editing-and-container-padding.md` and
`docs/research/firefox-153-154-urlbar-editing-value.md`.

## ADR-083: Protect narrow Top scrollbar input with a bounded no-drag guard

**Status:** Accepted from project-owner runtime evidence on 2026-08-27.
Firefox 153.0.4/154.0/154.0.1 source comparison and the complete ordinary
automated gate are complete; clean-profile reproduction, real scrollbar/window
dragging, multi-window, private-window, accessibility, and Browser Console
validation remain `not run`.

Keep the existing edge panel, composable root, nested container/wrapper, Space,
Separator, and Flexible-space `-moz-window-dragging: drag` declarations. In the
existing 560 CSS px narrow tier, add one absolutely positioned pseudo-element
to the Top panel's block-end edge. Its block size is the existing
`--fennevia-space-3` token (12 CSS px), its inline inset is zero, it is
`pointer-events: none`, and it contributes only
`-moz-window-dragging: no-drag`. It paints no visible content and changes no
layout size.

Do not set the scroll root itself to no-drag. Firefox 153.0.4, 154.0, and
154.0.1 independently union every visible `drag` and `no-drag` frame border box
and compute the final native region as `drag − no-drag`; a root-sized no-drag
box would therefore erase every nested drag box as well. The bounded guard
subtracts only the native thin horizontal scrollbar hit band. Pointer events
pass through to Firefox's scrollbar, while the remaining Top panel continues
to provide a window-drag path. The guard may reserve that bottom strip even
when no scrollbar is currently visible in the narrow tier; this deterministic
12 px cost avoids an observer, scroll-state dataset, pointer forwarding, or a
second window-drag owner.

**Reasoning:** The reported narrow layout rendered a usable-looking scrollbar,
but its coordinates remained part of the native caption region, so Windows
moved the Firefox window instead of dragging the thumb. Hiding the scrollbar,
disabling overflow, or making all Top content no-drag would respectively remove
an access path, clip configured controls, or regress titlebar usability. A
pointer-transparent bounded subtraction matches Gecko's region model and keeps
the fix isolated to the observed hit band. Implementation and evidence are in
`plans/016-urlbar-editing-and-container-padding.md` and
`docs/research/firefox-153-154-narrow-top-scrollbar-drag.md`.

## ADR-084: Adopt the owner four-edge default and shield web content during customization

**Status:** Accepted from direct project-owner layout and visual evidence on
2026-08-27. Implementation, focused automated coverage, and the complete
ordinary gate are complete; the real Firefox visual, pointer, keyboard,
accessibility, multi-window, private-window, and recovery matrix remains
`not run`.

Use the owner's current valid version-2 tree as the deterministic fresh,
malformed-fallback, and Reset layout composition, without copying profile- or
extension-specific Firefox widgets. Top keeps Back, Forward, Reload/Stop, Home,
Trust, an empty Expanded wrapper, the project handoffs, Customize, private
indicator, and window controls. The configured tabs side keeps a
`standard`-padded Row containing `Expanded(Address launcher)` in
`with-site-status` style, then `Expanded(Tabs)` in `with-new-tab` style, then a
Separator. The opposite side keeps `Expanded(Bookmarks)`, and Bottom keeps
`Expanded(Center(Downloads status))`. The existing tabs-side swap remains
authoritative. Valid persisted version-2 layouts remain user-owned and are not
rewritten when this default changes.

While the Fennevia customize session is open, the Top root also renders one
project-owned full-frame backdrop at stacking level 1. It uses a 48% black mix,
accepts pointer hit testing, and is explicitly outside the native window-drag
region. Existing edge panels remain above it at level 2, the central customize
drawer remains above it at level 3, and the floating inspector retains its
higher shared-frame level. The backdrop is non-focusable and decorative to
assistive technology: it blocks pointer and wheel targeting of web content but
does not claim modal semantics, close the editor, inspect content, set `inert`
on Firefox DOM, move a native node, or create another host/controller. Svelte
mount ownership removes it on every customize close and frontend disposal;
fail-open teardown also removes the session attribute and project frame.

**Reasoning:** The owner's saved layout and screenshot provide more exact
evidence than reconstructing a new default from visual coordinates. Its padded
address Row already supplies the horizontal breathing room requested earlier,
so removing the launcher's duplicate inline margin aligns it with the Tabs
interior while preserving vertical comfort. During customization, visible page
content competes with the translucent editor and remains an accidental click
target. A passive project-owned backdrop creates clear visual hierarchy and a
safe pointer boundary with no privileged content mutation or parallel input
owner. Implementation and evidence are in
`plans/017-owner-default-layout-and-customize-backdrop.md`,
`src/firefox/customize-layout/migration.ts`, `src/shell/App.svelte`, and the
focused layout/frontend tests.

## ADR-085: Adapt Firefox 155 result picking and hand asynchronous search modes to Firefox

**Status:** Accepted within the direct project-owner Firefox 155 compatibility
request on 2026-09-06. This extends ADR-061's version-specific execution
contract; it does not change native ownership, privacy, or the published
prerelease's installer support boundary.

Firefox 155 changes `gURLBar.pickResult` from positional arguments to an options
object and resolves the destination through `browserId`. The privileged
suggestions bridge chooses the 155 contract from runtime version metadata,
re-resolves the selected browser at activation, validates its ID as a positive
safe integer, and passes `{ result, event, browserId }`. Firefox 153/154 retain
their positional call. The ID, result, event, and owner stay inside the bridge.
Missing IDs and native throws use existing privacy-safe errors and clear result
authority; raw submission and complete native handoff remain available.

Firefox 155 also defers search-mode follow-up queries until asynchronous mode
application finishes. Those queries outlive the synchronous controller proxy
that keeps custom results out of the native view. On 155 and newer, a result
whose native payload has `providesSearchMode` is therefore classified as
`native`, including an otherwise ordinary SEARCH row. Activation uses the
existing draft-preserving complete-native-Urlbar handoff. Firefox's input then
owns selection, mode application, subsequent queries, and the native view.
Handoff guarantees focus and the draft; opening suggestions follows Firefox's
normal keyboard/input behavior. Ordinary URL and search submission still use
native `pickResult` directly. The 153/154 synchronous continuation is unchanged.

**Reasoning:** The untouched package reproduced the owner's execution failure
on Firefox 155.0.1. Correcting its arguments exposed a second, independently
reproduced native-view leak when selecting an engine alias. Using the existing
native fallback avoids extending a privileged controller substitution across
asynchronous work or reconstructing Firefox's search-mode protocol. No new
controller, timer, observer, frontend field, dependency, endpoint, or preference
is introduced. This version selection is an implementation contract, not a
promise that later Firefox releases preserve it.

Exact official source pins, first-causal evidence, compatibility-canary review,
focused regressions, cross-version production probes, other-feature audit, and
remaining release rows are in
[`research/firefox-155-compatibility.md`](research/firefox-155-compatibility.md).

## ADR-086: Control tab-drag scrolling with distance, dwell, and available overflow

**Status:** Accepted by direct owner request on 2026-09-06. Retains
ADR-062/063/071/072/073/081 drag, partition, keyboard, and native-tab ownership.
The scrollbar suppression mechanism below is superseded by ADR-087; the speed
policy and lifecycle remain current.

The existing tab drag lifecycle owns one optional animation-frame loop for the
currently eligible pinned or regular partition. Scroll speed is expressed per
second, uses the actual row size and visible extent, and starts in a precision
range that is independent of the number of tabs. The outer part of the edge
band adds a continuous distance-dependent acceleration after a short dwell.
Only its upper speed bound grows with actual overflow; it falls near the
destination end. Moving inward immediately lowers speed, leaving the band
stops motion, and reversing direction or changing partitions resets the dwell.
Frame gaps are capped, fractional movement accumulates, and no inertial or
smooth-scroll animation survives pointer exit. Horizontal Tabs uses the same
policy on its own axis.

Firefox 155's `EventStateManager::PostHandleEvent` invokes
`ScrollContainerFrame::DragScroll` regardless of `preventDefault`. The latter
uses a fixed device-pixel step only when a scrollbar is present and may walk
to scrollable ancestors. During a validated tab drag over the owned strip,
temporarily mark its project-owned partitions/list and ancestors up to its
existing surface root with `data-fennevia-tab-scroll-owned`. A package-scoped
rule uses `overflow: hidden`, `scroll-behavior: auto`, and no scroll snapping.
This retains programmatic scrolling and the existing stable vertical gutter.
It never selects or mutates Firefox-owned ancestors. Leaving the drop target,
window blur/exit, drop, cancel, source loss, frame failure, or unmount restores
the exact previous marker state. Ordinary wheel/scrollbar behavior resumes
when this transient ownership ends; wheel/scrollbar manipulation during that
drag is not a separate scrolling path.

Every scroll refreshes the existing cached-geometry drop preview, including
when the pointer is stationary. The loop does not retain `DragEvent` or
`DataTransfer`, add another drag coordinator/reveal controller, change the
native transfer payload, or add persistence, logging, dependencies, or native
API calls. The existing bridge remains responsible for validating the actual
move and normal/private transfer authority.

**Reasoning:** A fixed faster step would make a slightly overflowing strip
harder to reorder precisely; raw tab counts ignore window size and row size.
Adding a second scroller without addressing Firefox's own step would also
prevent predictable slow movement. A bounded local controller gives the
pointer direct speed control with deterministic cleanup. Source pins,
independent design provenance, validation, and outstanding physical-drag rows
are in `docs/research/firefox-155-tab-drag-scroll.md`.

## ADR-087: Keep native tab scrollbars visible throughout drag scrolling

**Status:** Accepted by direct owner follow-up on 2026-09-06. Supersedes only
ADR-086's suppression of the scrolling list and partition scrollbars.

The pinned and regular partitions retain their normal native scrollbars during
a tab drag. Firefox paints each thumb from the real scroll position and extent,
so the owner can see progress through a long list. Existing scrollbar sizing
and stable gutters remain in effect; no replacement track or thumb is drawn.

The existing source/external drag state renders one transparent, non-focusable,
`aria-hidden` receiver as a sibling of the list inside the project tab strip.
It covers the strip during the drag and bubbles drag events to the existing
strip handlers. Its local stacking level is above row previews and indicators;
the strip isolates that level from other surfaces. Since the receiver's frame
ancestry excludes the list and partitions, Firefox's ancestor-based
`DragScroll` path does not reach those scroll containers. Only the receiver's
project-owned ancestors up to the existing surface root receive the temporary
overflow/smooth-scroll/snap suppression marker from ADR-086. Cleanup restores
their exact prior marker state, and the existing drag lifecycle removes the
receiver on completion/cancellation. Normal scrollbar input resumes then.

**Reasoning:** A stable gutter alone does not show the current position.
Keeping the real scrollbars painted supplies that feedback without a second
position model, while routing tab-drag hit testing outside the scroll
containers separates the native fixed-step path from the progressive scroller.
No Firefox-owned DOM, extra drag coordinator, global stacking system, timer,
bridge contract, preference, or data flow is introduced. The focused Firefox
155 fixture checks actual hit-test targets, scrollbar styles, scrolling,
reordering, and cleanup; physical OS drag validation remains separate. See
`docs/research/firefox-155-tab-drag-scroll.md` for evidence and limitations.

## ADR-088: Give floating panels their own background opacity

**Status:** Accepted implementation for the direct 2026-09-30 compatibility
request. Supersedes only ADR-051's surface/tint source and alpha composition.

Firefox 157 Nova changes the toolbar color into an overlay with 40% light or
20% dark alpha. Multiplying that alpha by Fennevia's glass mix makes independent
floating backgrounds almost disappear. Prefer Firefox's panel color for both
glass variants, with the toolbar token and existing literal light/dark color
as fallbacks. One project-frame `--fennevia-panel-base` normalizes source alpha
to one with relative `rgb()` before the existing Fennevia opacity is applied.
Customized opacity with an empty color uses that same base. Explicit custom
colors and forced-colors remain authoritative.

This may modestly change the default tint hue on older builds, in exchange for
using the native token intended for floating panels. It adds no version branch,
native DOM/style mutation, preference, observer, timer, dependency, or logging.
The existing near-solid and accessibility paths continue to consume the shared
glass tokens. Source pins, real-engine before/after alpha measurements, restored
test fixtures, and remaining visual checks are recorded in
`docs/research/firefox-157-compatibility.md`.

## ADR-089: Release background hover holds even when exit coordinates remain inside a panel

**Status:** Accepted implementation for the owner's 2026-09-30/10-01 follow-up.
Refines ADR-067's window-level null-destination geometry exception only.

When Firefox is already behind another application, hovering its exposed edge
can reveal a panel without activating Firefox. Moving into the covering window
can leave coordinates inside Firefox's panel rectangle. The old geometry
exception drops that exit, and no second window blur is required to occur.

The existing window-level pointer-out fallback now applies the geometry
exception only while `isChromeWindowActive()` is true (document-focus fallback
for callers without that adapter). A background null-destination exit releases
the pointer holds through the existing shared window-leave timer. Foreground
tab-select mutation noise, focus/keyboard/popup holds, drag ownership, and the
previous no-background-focus-restoration rule remain intact. No new listener,
timer, preference, native dependency, or production diagnostic is introduced.

The Firefox 157 fixture reproduced all four edges remaining `pointer-revealed`
before the change. Afterward, eight foreground/background cases pass, including
capture/target/bubble delivery, delayed background hide, retained foreground
noise protection, normal in-window exit, and unchanged window activation.
These use real chrome-window focus with synthetic pointer events; actual
cross-application mouse movement/taskbar behavior awaits owner confirmation.
The source pin and bounded test-only evidence are in
`docs/research/firefox-157-compatibility.md`. This is not established as a new
Firefox 157 regression; the broad geometry exception predates this release.

## ADR-090: Keep healthy resting chrome hidden behind independent native dialogs

**Status:** Owner-requested policy refinement, 2026-10-01. The owner explicitly
asked to keep original Firefox chrome hidden while displaying popup alerts,
following the report that it sometimes remains visible after a prompt closes.
This supersedes ADR-032's unconditional native-toolbar reveal for known
window/tab/content dialogs only; native prompt ownership and fail-open remain.

The existing WindowShell environment observer continues to suppress all custom
surfaces while Firefox's `#window-modal-dialog` or `browser[tabDialogShowing]`
is open. Those independent native dialog containers remain Firefox-owned,
visible, focusable, and unchanged. NativeUi can retain its healthy resting
toolbar layout during that interval. An already deliberately revealed native
toolbar/sidebar, unknown modal fallback, customize mode, DOM fullscreen, and
any health failure retain complete native fallback. No security notification
anchor, permission decision, anti-clickjacking delay, or prompt button changes.

Dialog-time native focus restoration must not become a new persistent reveal
hold. Pause clears pending native-handoff callbacks; focus events during the
dialog cannot acquire a new hold. On close, only a previously intentional
native reveal can reacquire its still-current native focus. The existing
observers, timers, controller, and native access paths remain the owners.

Firefox 157 source pins, probe evidence and exact remaining checks belong in
`docs/research/firefox-157-native-dialogs.md`. Eight real native accept/cancel
cases pass, including unsaved-tab close. No broader modal or cross-platform
support is implied.

## ADR-091: Download launcher progress and fixed window controls in scrolling panels

**Status:** Owner-requested follow-ups for 0.19.0-beta.1, 2026-10-01. Refines
ADR-074's presentation while retaining its saved layout and editor.
The panel-wide window-control dock placement is superseded by ADR-092;
the panel-wide side overflow policy is superseded by ADR-094. Download and
bookmark behavior remains current.

The downloads launcher subscribes to the existing anonymous, per-window
Downloads adapter. Active downloads render a weighted progress ring; unknown
size renders a static segmented ring. No active downloads restores the icon.
The Downloads status widget reuses the same icon with its existing subscription.
Its localized accessible name includes active count and known percentage or
unknown-size description. There is no animation, polling, byte-count metadata,
independent native view, or completion popup. Activation retains the native
Downloads handoff and shared popup hold. Firefox 157's `indicator.js`,
`indicator.css`, and `DownloadsCommon.sys.mjs` at
`fdd757a2e09c9471cddf383e64e631e4ce178499` are behavior references only; the SVG
and styles are independently authored from the existing project contract.

Outside customization, each panel renders its configured window-control items
once in a non-scrolling dock: inline-end for horizontal panels and block-end for
side panels. Configured traversal order, panel membership, action bridge,
health identity, and cleanup remain intact. The editor renders the saved tree;
leaving it returns those controls to the dock. No native nodes move, no extra
window observer or control instance is introduced, and each surface retains
its existing hide/reveal policy. Removed controls are not silently recreated.
Nested rows contribute their minimum content width to the side scroller, and
columns start at a reachable inline edge instead of centering clipped overflow.

Bookmark guards still disable actions during a pending open. Disabled styling
dims the new-tab glyph instead of overriding the button's hover/focus visibility.
This prevents hidden actions becoming visible after middle-click while keeping
keyboard access. No new Firefox internal dependency, schema, dependency,
production logging, or data flow is introduced. Real-engine regressions live
in `tests/firefox-ui-controls-probe.mjs`; results and remaining limits are in
the Firefox 157 release validation record.

## ADR-092: Keep pinned window controls in their configured layout container

**Status:** Accepted by direct owner follow-up on 2026-10-01 after the
0.19.0-beta.1 release. Supersedes only ADR-091's panel-wide dock placement.
ADR-094 supersedes the containing-node pinning/minimum-width mechanism below;
the saved-parent, order, alignment, and adjacent-group policy remains current.

The owner places window controls alongside other tools in the same custom Row.
Extracting them into a panel-wide dock changed their vertical alignment and
moved side-panel controls to the bottom. Ordinary rendering must retain the
saved parent, order, padding, and Row/Column direction, as customization does.

Group only consecutive window-control siblings at their original position.
Use inline-axis CSS sticky positioning for the group and its containing layout
nodes. Ancestors retain their minimum content extent, so a narrow control-only
Row can stay visible while another Row overflows. Pinning has no block-axis
inset: a side-panel Row remains at its configured height. The group inherits
the existing control size and spacing, centers in a Row, and may wrap when the
scroller is narrower than the controls. A local stacking level keeps the
controls above overlapping scrolled siblings; existing panel, popup, and
inspector stacking remains unchanged.

No preference migration, native DOM move, new observer, geometry callback,
timer, window-control adapter, or duplicate control is introduced. Customize
mode renders the original individual items. Surface reveal/hide, native
actions, activation health, and fail-open keep their existing owners.

Focused Firefox geometry, pointer hit testing, scrolling, and restoration
evidence is recorded in
`docs/research/firefox-157-window-control-row-alignment.md`.

## ADR-093: User-initiated portable Fennevia settings files

**Status:** Accepted by direct owner request and scope confirmation on
2026-10-01: export/import all Fennevia layout, appearance, panel, and interaction
settings. This explicitly extends ADR-045's profile-local persistence exception
to user-selected local JSON files. No browsing data or arbitrary preference
access is authorized.

Customize > Panels contains a dedicated Settings backup section. Export writes
the effective values of the three existing customize preferences, under the
closed `fennevia-settings` version-1 envelope. Import reads at most 64 KiB of
UTF-8, validates the existing bounded schemas and retained Customize access,
then requires an inline replacement confirmation. The default focus is Cancel;
Escape cancels the preview and returns focus to Import. Confirmation also
returns focus there. English and Traditional Chinese use the existing catalog.

File pickers remain Firefox-owned. Paths, raw JSON, and native widget identifiers
stay in `src/firefox/settings/`; the frontend receives fixed status values,
counts, and a single-use opaque preview token. Exports contain toolbar widget
references but no adoption authority: the receiving profile recomputes adoption
against CustomizableUI's actual placed/unused inventory. `getWidget(id)` alone
is insufficient because Firefox can wrap arbitrary XUL IDs. Missing references
remain in the layout without installing extensions or moving arbitrary DOM.

Before applying, compare the three current preferences with their pre-selection
snapshot. Changed settings invalidate the preview. Apply runs synchronously,
restoring prior preference presence/values and exact native sibling order on
failure. A rollback failure propagates to the existing fail-open boundary.
The operation is not a crash-atomic Firefox preference transaction. Export
reserves a unique sibling temporary file exclusively, writes/flushed bytes,
then moves it to the destination; overwrite requires the native picker's Replace
result. Clean up owned temporary files and invalidate pending selection/read
callbacks on cancellation or disposal. A native picker already open has no
cancel API; its late result is ignored.

No dependency, network service, resource mapping, observer, diagnostic payload,
or general preference editor is added. Existing shared Customize ownership,
pref observers, native adoption policy, and health/fallback remain authoritative.
Source pins and validation: `docs/research/firefox-157-settings-transfer.md`.

## ADR-094: Scope overflow and customize scrolling to the configured container

**Status:** Accepted by direct owner follow-up on 2026-10-01, unreleased.
Supersedes ADR-091's panel-wide horizontal side overflow and ADR-092's sticky,
minimum-content-width ancestors. Retains the configured window-control group.

A wide tool Row must not make its sibling address launcher and Tabs part of
one horizontal side-panel scroller. Each Row/Column owns its bounded overflow:
Rows scroll horizontally, Columns scroll vertically and constrain their inline
extent. The fixed base flow remains a scroll owner for its direct children.
Natural sizing and explicit Expanded sizing retain their existing meaning;
wrappers do not acquire a second independent scrolling model.

Window-control groups remain inline-sticky inside their actual scroll owner,
with local wrapping limits. Their containing nodes no longer force a larger
minimum width or pin entire subtrees. A pointer-transparent, bounded no-drag
band at each container's scrollbar edge reuses ADR-083's existing pattern;
it is outside the scrolling content and introduces no observer or timer.

Customize's existing single animation-frame loop targets the receiving
Row/Column. Cached insertion midpoints compensate for that container's scroll
and for ancestor movement. Stop, drag end, customization exit, and disposal
retain the existing cleanup path and clear the current scroll target.

No preference/schema migration, native DOM mutation, new Firefox API,
dependency, data flow, logging, or recovery policy is introduced. Evidence,
including reproduction with the owner's local redacted layout, is in
`docs/research/firefox-157-scoped-container-scroll.md`.

## ADR-095: Tauri GUI 與 Rust 安裝核心，PowerShell 保留手動備援

**Status:** Accepted for implementation，2026-11-08；2026-11-09 實作中，尚未發行。直接擁有者需求確認新 GUI
不使用 PowerShell、保存 Firefox／Profile 位置，並考慮未來 Linux。
目前 ADR-049 仍描述已發布的 PowerShell WinForms GUI；此決策不把它標為已取代。

選用 Tauri 2、Svelte 5 與 Rust。新 GUI、掃描、預覽、安裝及 UAC worker
不呼叫或內嵌 PowerShell；保留現有 CLI/TUI 作為可獨立執行的手動備援。
Rust core 與 Windows 平台 adapter 分離，UI 不提權，封閉的原生 worker
執行必要的完整雙根交易。未來 Linux 需另案提供實際平台與 Firefox 證據。

此選擇移植現有安裝行為而非另訂安裝格式：保留 manifest、ownership、journal、
預覽同意、路徑限制、hash 驗證、rollback、精確移除與 fail-open 復原要求。
新舊引擎必須通過雙向操作與共同契約測試。跨引擎計畫不能沿用先前的操作同意。

本機偏好只保存明確選擇的 Firefox／Profile 路徑組合，可忘記且每次重驗；
保存不是安裝授權。新資料流、IPC、依賴與 WebView2 離線部署須在實作時一併
更新安全、發行與來源文件，不放寬日誌或安全規則。

選擇理由、替代方案、官方來源、分階段退出條件及完整驗收：
`plans/019-native-gui-installer.md`。待實際交付再記錄取代 ADR-049 的範圍；
不將本次規劃視為發布或新平台驗證。

初步實作與驗證範圍見 `docs/research/tauri-installer-initial-validation.md`。
後續原生交易與 IPC 的實作決策及限制見 ADR-096；初次驗證紀錄保留原本時間點。

## ADR-096: 原生交易、單次確認與按需 UAC worker

**Status:** Accepted for development，2026-11-09；直接擁有者要求繼續實作交易、rollback 與 UAC。
此決策不宣告 P4／P6 全部完成，也不放寬 ADR-095 的正式發行條件。
後續 ADR-097 取代本節末尾的 development-only、staging ACL 與尚未封裝限制；
下方保留這個增量當時的理由與驗證範圍。

使用固定 sibling Rust worker 執行完整雙根交易，GUI 保持一般使用者權限。
renderer 僅送單次 approval token、digest、明確確認及是否接續 UAC；host 保存
實際 request，worker 重新驗證目標 file identity、來源、ownership 與計畫。
兩個目標鎖採排序後的 `Global\FenneviaInstaller-<SHA256>`，identity 為
`target:` 加上小寫、正斜線的絕對根目錄。新版 PowerShell 備援共用相同協定；
歷史腳本不受此鎖約束。不同 serializer 的 ownership 比較先做完整 schema 驗證
再正規化資料；兩個根目錄的實際 ownership bytes 仍必須一致。

每個根目錄有 private staging、flushed backup／journal，現有檔案與空目錄以
handle rename 暫存，失敗依反序復原，保留原物件的 ACL。新建、重新命名採
已開啟 parent handle 的相對操作，另驗證 final path，拒絕 reparse、alias 與
mutating hardlink。Windows 實作依官方 [NtSetInformationFile](https://learn.microsoft.com/en-us/windows-hardware/drivers/ddi/wdm/nf-wdm-zwsetinformationfile)
及 [FILE_RENAME_INFORMATION](https://learn.microsoft.com/en-us/windows-hardware/drivers/ddi/ntifs/ns-ntifs-_file_rename_information)
契約；使用 windows-sys 宣告，沒有複製第三方實作。

以 SID-only、本機、單次 nonce、64 KiB 上限的 named pipe 取代磁碟上的提權
request。雙向驗證 PID／固定映像位置與原 SID，拒絕換帳號；GUI／worker EXE
持續開啟並拒絕 write/delete sharing。命令列只有 nonce，沒有完整目標路徑。
正常執行已完整 rollback 且確認 program root 無法寫入後，才提供使用者點選的
UAC continuation，使用 Windows `runas` 啟動同一 worker，不啟動提權 WebView。

完成 mutation／rollback 後先寫 `result.json`，等 GUI acknowledgement 再清理
備份並送最終結果。沒有 acknowledgement 就保留 journal；最後回覆遺失仍顯示
未知結果、阻擋 session 重試，重新開啟後須檢查狀態。沒有自動刪除殘留捷徑。

完整 release-container verifier 尚未移植，因此來源寫入只開放既有 marker-owned
開發 Profile 與 disposable Firefox copy；合法既有 ownership 仍可 Disable／Uninstall。
新建開發檔案保留 staging private ACL；正式 Program Files 權限策略、發行 manifest
映像驗證、fixed offline WebView2、實際 UAC／GUI 操作與 Firefox 發行矩陣仍是退出條件。
證據與未執行列見 `docs/research/tauri-installer-transactions-validation.md`。

## ADR-097: 原生發行安裝器、離線 runtime 與共用位置保存

2026-12-25 更新。現行發行包只接受完整的原生安裝器，已移除舊 C# 啟動器。
WinForms 手動備援經使用者確認後，由系統 Windows PowerShell 啟動同一份已驗證的
GUI 腳本。以下版本和檔案數保留原始決策紀錄，現行釘選與授權見
[十二月工具鏈審查](dependency-reviews/2026-12-toolchain.md)。

**Status:** Accepted，2026-11-09。擁有者要求完成可用的 Tauri 安裝器，並追加
PowerShell 掃描／記住位置、同步文件及檢查通過後直接推送 main。這是實作整合，
不是公開 release publication 或人工測試豁免。ADR-049 的 WinForms EXE 啟動方式
由新 source build 的原生 EXE 取代；已發布 ZIP 與歷史證據不修改。

完整 `RELEASE-MANIFEST.json` 驗證加入原生引擎：來源身分、exact inventory、
每個檔案 hash／size、privileged artifact policy、Firefox x64 PE 與 Release channel。
來源樹仍限開發標記；驗證過的 release container 可使用明確選取的 registered
Profile 或現有合法 ownership。Disable／Uninstall 不依賴完整 source。新檔案在
rename 後繼承目的地 ACL；原物件以 rename 保留 ACL 供 rollback，staging 仍 private。

新包包含 GUI、worker、固定 WebView2 157.0.4341.42 x64、262 筆原生檔案 inventory
與完整 notices。GUI 編入 worker SHA-256；runtime 的 257 筆檔案 hash 編入兩個 EXE。
只有建置工具可下載固定 CAB，執行時缺件直接拒絕。Microsoft 官方 runtime 的
`Trust Protection Lists` 目錄空白僅在 release-container 路徑與 exact pinned inventory
中允許，不修改 Firefox 安裝／ownership 相對路徑規則。不新增廣泛 DLL allowlist。
雜湊不是發布者簽章，使用者仍需信任來源與核對 ZIP checksum。

WebView 先隱藏載入空白文件，再透過官方 API 關閉這個 app 的 reputation checking、
autofill 與 password saving，成功後才載入嵌入 UI。Wry 0.57.1 在內部建立環境選項，
Tauri 2.12.5 沒有公開 custom crash reporting option，因此 vendoring MIT
`webview2-com` 0.39.1，唯一實作改動將該預設值設為 true，阻止 crash dump 上傳
Microsoft。保留上游 MIT license、來源與 patch record；未實作自訂 uploader。
不使用 Microsoft 不支援於 production 的 Chromium flags，也不變更 OS SmartScreen。
未宣稱關閉所有 OS/runtime diagnostics；網路擷取與乾淨機器人工測試仍未執行。
選項依 [Microsoft environment contract](https://learn.microsoft.com/en-us/microsoft-edge/webview2/reference/winrt/microsoft_web_webview2_core/corewebview2environmentoptions)
及 [WebView2 privacy](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/data-privacy)。
待 upstream 暴露選項後移除此單點 patch，保留 regression test。

PowerShell release console 新增 per-user/per-machine registry views 與常見路徑掃描，
明確選取後詢問保存；與 GUI 共用 schema 1、十組／64 KiB 上限、SID-only DACL、
user mutex、revision CAS 與 atomic replace。保存不帶 plan、憑證或預設 Profile 同意；
每次重驗，損壞資料必須明確清除。沒有 saved file 仍可手動選擇或用 scripted targets。
worker 不讀偏好，舊 WinForms 保留手動備援但不新增同一套偏好 UI。

worker 以同一驗證 pipe 傳送固定 phase/count，GUI 只讀取該 bounded snapshot。
進度遺失不取消交易；authoritative result／ACK／receipt 語意維持 ADR-096。
UI 同步 dispatch 不能在 Wry UI callback 內等待；privacy 設定完成後移至 blocking
task dispatch navigation，frontend-ready IPC 才算通過啟動 smoke。

工具鏈／lockfiles 固定，原生建置使用 CRT static、PE reproducible 與來源路徑 remap；
release preflight 以兩個 source／Cargo target 目錄建立並比較 ZIP。Tauri 明確啟用
custom-protocol production context，避免 codegen 把本機 config_parent 編入 EXE；
打包時掃描原生 binary 的 ASCII／UTF-16 本機建置路徑，發現即拒絕。精確來源、授權、advisory
與驗證限制見 dependency review 及 `tauri-installer-release-validation.md`。
無 Node/Rust/PowerShell GUI runtime 依賴；Linux、簽章、公開 release 與未跑的
人工 UAC／硬體矩陣仍不可宣稱已完成。


## ADR-098: User-selected managed local WebExtensions with native temporary restoration

**Status:** Accepted by explicit owner instruction on 2026-11-09; implemented, unreleased.

The owner approved plan 020 for consumers importing extensions supplied by others,
then explicitly accepted the demonstrated same-ID concurrency limitation. This
narrowly supersedes plan 004's blanket local-extension prohibition and the generic
registry prohibition only for this bounded feature. ADR-002's privileged userscript
ban, ADR-012's runtime-network ban and normal native security ownership remain.

Import a folder or XPI/ZIP into versioned, profile-owned copies outside all Chrome
Registry mappings. Require an author-provided stable Gecko ID. Present native
manifest-derived permissions for explicit local trust consent. Store bounded
registry state, payload integrity digests and incomplete-work checkpoints; no
source path, third-party storage, Sync/export or network updater. Use one optional
process service, the existing normal-window-ready signal and a restricted per-window
bridge. Private-only startup waits. Failures must not block shell health or fallback.
Disable uses native disable; removal uses native uninstall and may clear addon data.
Normal shutdown adds no uninstall. Signed packages keep Firefox's native route.

Firefox 159.0.1 BuildID 20261102144711 preserved MV2/MV3 fixture storage, UUIDs and
optional grants over two complete process restarts, but replayed onInstalled and
never onStartup. Concurrent same-ID installs both succeeded and the latter replaced
the former; onInstalling cannot veto this path. Reject known conflicts, serialize
our work, invalidate intent on observed foreign activity, and stop retries. The
owner accepts the remaining non-cancellable race window. Never claim atomic
non-overwrite, mutate a foreign installation to recover, or patch XPI internals.

Sources, exact reproduction, first harness compatibility error and limitations:
[Firefox 159 feasibility](research/firefox-159-local-extension-feasibility.md).
No old-project or external-loader code is copied. Implementation must update the
internals map, recovery contract and generated artifacts and pass normal CI checks.

The implementation accepts only ordinary paths on Windows SystemDrive. Per-ancestor
nsIFile.fileSize/target validation rejects resolved reparse paths; no scripted
drive-type capability has been established for other volumes. Hash inventories
detect changes but do not provide an OS sandbox against a same-user file-system
attacker. Files remain outside Chrome Registry and installer-owned package roots.

An update checkpoint preserves the old payload plus one pending generation. Only
native success commits new metadata. Interrupted entries wait for explicit retry;
retry restores the old copy and cleans the pending copy after success. Partial
cleanup preserves unknown/corrupt files rather than expanding deletion ownership.
Release correction (2026-11-09): the original implementation's
AsyncShutdown.profileBeforeChange hook is superseded by IOUtils.profileBeforeChange.
The service uses its system module global for native APIs: copying window.IOUtils
into a plain object does not change the DOM promise's owning global. The actual
AutoConfig startup/early-quit probe exposed stranded work after that window died.
The IOUtils-owned barrier drains work before its final flush; normal shutdown
does not add per-addon uninstall. The runtime's ordinary stop disables proven-owned
items and the optional service never participates in shell health requirements.
Validation: [implementation record](research/firefox-159-local-extension-implementation.md).

## ADR-099: Keep native widget labels and make download pause independent of media packaging

**Status:** Accepted for the 2026-12-25 owner request. Amends ADR-046 and
only the paused download state in ADR-060.

Firefox 160 removed the legacy widget properties API. Extend the existing
per-window Fluent map for unused built-ins. Keep live and palette node names
first, the existing guarded fallback last, and all command handling in Firefox.
Mini Window, Fire Button and tab groups remain native, including rollout,
private eligibility and confirmation. Do not create missing widgets or change
rollout preferences at runtime.

The old Firefox media pause resource fails in 162 and the replacement fails
in 159. An original decorative two-bar path in ShellIcon uses currentColor
and preserves the localized Downloads status. This removes one external
resource dependency without adding version data to the frontend, probing
resources at runtime or changing their exposure. Both Firefox mask maps now
live in one typed module shared with the real-browser regression test.
The installed code adds no observer, preference, log or privileged operation.

[Source comparison, test results and limits](research/firefox-162-0.21.0-beta.1-release-validation.md).

## ADR-100: Keep routine work and personal prereleases lightweight

**Status:** Accepted on 2026-12-25 at the owner's request. Applies from
0.21.0-beta.1 while the project is for personal use. Updates ADR-039 for
local work and replaces mandatory full testing for every prerelease.

Use direct requests, focused changes and relevant checks. Only require
research, formal records and independent testing where the change needs
them. The [personal prerelease checklist](testing-and-recovery.md#personal-prereleases)
accepts matching existing evidence. Optional manual and hardware rows can
stay unrun without a separate waiver, including on tagged prereleases.
Full qualification still applies for stable releases or broader distribution.

The previous releases' individual exceptions remain historical. A change to
testing cadence does not grant publication permission or expand support.
Windows CI, security reviews, privacy, native ownership, fail-open recovery,
installer safeguards, licensing and verified publication remain in force.

## ADR-101: Use Bun for JavaScript development and Windows CI

Accepted 2026-12-25 at the owner's request. The [evaluation](../plans/021-bun-tooling-evaluation.md)
identified two Node loader hooks, the installed dependency inventory and
coverage accounting as migration risks. Use one pinned runtime for both
JavaScript projects, keeping independent locks so the installer can still
build in the second release tree. Retain the existing Vite, Svelte, Rust
and PowerShell boundaries. Firefox executes the same package format.

Use explicit local imports and a temporary test module tree for teardown
injection. Bun runs test files with separate globals in four workers.
Count executed lines and functions across both production source trees
using LCOV. A per-file percentage average would change the acceptance
criteria. Keep both aggregate floors at 80% and reject incomplete reports.
Node-compatible standard library imports remain supported by Bun.

The [dependency review](dependency-reviews/bun-1.5.0.md) records the
Windows shims and the checks required on upgrades. Prior release evidence
continues to describe the toolchain used for those artifacts.

## ADR-102: Firefox-owned page and tab actions

Accepted 2026-12-26 with explicit project-owner approval of the additional
window-local fields and operations in [the security policy](security-and-privacy.md#7-user-derived-frontend-data).

The shell hid several useful shortcuts and rendered grouped or paired tabs
as unrelated rows. Project only bounded group text and predefined color,
collapse and visibility, split pairing and focus, bookmarked and sponsored
flags, and action availability. Reuse window-scoped opaque handles and
recheck the native owner on invocation. Omit actions when the required
owner or state is absent. No additional data leaves the owning window.

Let Firefox handle modified Enter, page bookmarking, link cleaning and
copy, tab search, session history and split creation. The strip toggles
existing groups and selects or separates native panes. Firefox still owns
group editing, persistence, history data, clipboard policy, VPN status and
all prompts. The full native controls and fail-open path remain available.
This narrows the earlier deferral of group and split support. A separate
group manager, session mirror and new external drag formats remain out of
scope. See the [source and live checks](research/firefox-162-native-workflows.md).

## ADR-103: Keep group editing and split transfers in Firefox

2026-12-26. Extends ADR-102 and narrows the popup timing rule of ADR-056
for the new-group panel only. The [live checks](research/firefox-162-tab-groups.md)
showed that Firefox discards a new group when its editor closes before it
can be shown. For this panel alone, move to the existing popup proxy while
it is still showing. The toolbar, permission and security popup rules
and the native fallback path remain unchanged.

Use Firefox's panel for all editing. Only available actions and the
existing bounded group and tab labels reach the controls. A folded group
can expose an inline list of its members using those same snapshots.
Treat the centre of a heading as a group drop only for one eligible local
tab. The edges remain insertion points.

Resolve native split membership at the instant a same-kind destination
accepts a drop. The destination receives its own handles after Firefox
moves each pair. This preserves ADR-063's normal/private separation and
fixed drag marker, without a second transfer registry or a session store.

## ADR-104: Delegate previews and group moves to Firefox

Accepted 2026-12-26. The owner approved the bounded measurements and
native operations in [§§6–7](security-and-privacy.md#64-test-only-resource-evidence).
This extends ADR-063 and supersedes ADR-103's single-tab heading limit.

Use Firefox's preview panel only for a live normal-window tab while its
project button owns hover or visible keyboard focus. Respect the browser
settings and retain text as the fallback. History and Recently Closed
Tabs use the existing Firefox widget. Fennevia needs neither an image
cache nor a second history or session model.

Accept a locally validated selection in the centre of a group heading.
Dropping one eligible tab on another after Firefox's dwell delay requests
the native creation editor. A heading drag moves a single native group
to a boundary between units. Preserve native split pairs and use the
existing drag coordinator. Resolve group ownership and membership again
at drop. Other windows see only the generic placeholder. A missed drop
or a dissolved group never detaches the representative tab.

Reuse unchanged immutable tab rows. Coalesce synchronous move notifications
within a selection move and restore notifications within one microtask.
An absent ready event cannot leave the strip waiting. Keep the complete
list for focus and drag geometry pending evidence for a more complex
layout. See the [measurements and tradeoffs](research/firefox-162-tab-performance.md).
