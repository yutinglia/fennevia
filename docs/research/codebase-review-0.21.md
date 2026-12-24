# Fennevia 0.21 code and design review

The findings describe the original source at `476701c`. Code references in
the original review point to that revision. See the
[implementation follow-up](#implementation-follow-up) for changes since then.
The published 0.21 ZIP remains unchanged.

**Start with recovery and editing.** Two installation engines disagree on
what identifies an installed release. The widget editor can change Firefox
before it knows an edit can succeed. Both paths need tests for failure and
rollback. The largest simplification is to keep one live layout model and
confine old formats to the preference reader.

## Installer recovery

**High priority · source inspection and digest comparison.** A user who
installs with Setup, disables the shell and then uses PowerShell to enable
it can get a source mismatch with the original ZIP. The reverse direction
also fails the digest comparison. One-sided Repair uses the same proof.

| Engine | Value written to `sourceManifestSha256` | Where the value is checked |
| --- | --- | --- |
| PowerShell | [SHA-256 of the package manifest](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/scripts/lib/installer/Ownership.ps1#L194) | [Repair](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/scripts/lib/installer/Planning.ps1#L465), [Enable](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/scripts/lib/installer/Planning.ps1#L835) |
| Native release worker | [SHA-256 of the package and release hash strings joined with a colon](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/installer/crates/platform-windows/src/worker.rs#L159) | [Ownership construction](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/installer/crates/installer-core/src/planning.rs#L333) and [package comparison](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/installer/crates/installer-core/src/planning.rs#L205) |

Computing both values on a local 0.21 release tree produced different
digests. The [cross-engine tests](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/installer/crates/platform-windows/src/transaction_tests.rs#L51)
build a synthetic source tree and call the planner directly. They skip the
worker's release-specific digest replacement. No installed profile was
changed to check this finding.

Keep using the [same tool and original ZIP](../installation.md#4-ownership-and-conflicts)
for those actions. Separate the durable ownership identity from the digest
binding a single approval to a verified distribution. Define an explicit
migration for previously written records. Keep full inventory, identity,
locking and source checks. Test both directions with a release tree, a
changed manifest, a modified installed file and a missing ownership side.

Two related differences need explicit cases.

- [GUI selection](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/installer/src-tauri/src/targets.rs#L190) and
  [worker preparation](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/installer/crates/platform-windows/src/worker.rs#L144)
  require both records for an unregistered non-development profile.
  [PowerShell](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/tests/release-installer.Tests.ps1#L334) can use one
  survivor as registration evidence. Preserve refusal when proof is inadequate.
- The [GUI warning](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/installer/ui/i18n.ts#L67) is fixed at build time
  even when the user selects another release. Return only the validated
  major-version list from [release validation](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/installer/crates/installer-core/src/release.rs#L179)
  in the preview. Test two different packages and source-free recovery.

## Widget edits

**High priority · reproduced with the [toolbar test window](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/tests/firefox-toolbar-widgets.test.mjs#L108).**

1. Start with Back at Top index 0. Publish an external preference edit
   replacing Top with Home and Customize. Before timers run, submit
   `remove-node` for the old revision at path `[0]`. It succeeds and
   removes Home. The [preference observer](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/src/firefox/toolbar-widgets/controller.ts#L1652)
   replaces the layout immediately. [Publication](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/src/firefox/toolbar-widgets/controller.ts#L1551)
   advances the revision later, so the [edit check](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/src/firefox/toolbar-widgets/controller.ts#L2030)
   accepts a stale path. Invalidate the old revision synchronously or
   compare the last published preference snapshot before applying the edit.
   Test the interval before the queued refresh and again after publication.
2. Add the unused Print widget with `parentPath: [44]`, or use a valid
   destination and make `setStringPref` throw. Both edits reject, but Print
   remains on Firefox's nav-bar without a saved adoption record.
   [Native adoption precedes tree insertion](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/src/firefox/toolbar-widgets/controller.ts#L1915).
   [Restoration](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/src/firefox/toolbar-widgets/controller.ts#L1763)
   can also forget an adoption after a failed native call.

Construct and validate the complete candidate tree, including Customize
reachability and serialization limits, before any native write. Reuse the
[settings transaction's placement rollback](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/src/firefox/settings/transaction.ts#L60)
for the affected widgets and preference only. Test the original area,
position, sibling order and preference after every failed step. Surface a
failed rollback separately.

## One layout model

**High priority · reproduced at the bridge-to-adapter boundary.** The
[tree limits](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/src/firefox/customize-layout/contracts.ts#L111) allow
48 direct children per list and 128 nodes overall. The
[bridge](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/src/firefox/toolbar-widgets/controller.ts#L1492) also flattens
each tree into `zones`. [The adapter](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/src/app/toolbar-widgets/validation.ts#L968)
applies the direct-child limit to this second representation during
[shell mount](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/src/shell/runtime/mount-shell.ts#L526).

| Input to the test window | Observed result |
| --- | --- |
| v2 Top with Customize and two Rows containing 24 + 24 spacers | Adapter created |
| Same tree with 24 + 25 spacers, 52 nodes total | Serialization succeeds, then `FENNEVIA_TOOLBAR_WIDGETS_STATE_ZONE_INVALID` |
| v1 Top with 36 separators | Migration produces 48 immediate children |
| v1 Top with 37 or 48 separators | Bridge construction throws `FENNEVIA_COMPOSABLE_LAYOUT_NODES_INVALID` |

The [v1 migration](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/src/firefox/customize-layout/migration.ts) inserts
12 additional Top controls. Handle overflow without silently changing the
saved preference or relaxing the limits. Exercise the full path from reading
a preference through mounting the adapter, including a truly oversized tree.

**Suggested removal order**

1. Move the [old surface assertions](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/tests/frontend-build.test.mjs#L900)
   and [tab tests](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/tests/tab-strip.test.mjs#L536) to the mounted
   [layout](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/src/shell/App.svelte#L421). One test checks a default-focus
   marker on Home in the old Top component. Test the resulting focus target
   for several layouts using the active renderer.
2. Retire the four fixed `*Surface.svelte` components and
   [ToolbarWidgetZone](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/src/shell/features/toolbar-widgets/ToolbarWidgetZone.svelte)
   once the tests exercise their replacements. These five files total 1,207
   lines and have no import path from the production shell entry. Keep the
   [progress light](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/src/shell/surfaces/EdgeProgressLight.svelte).
   This saves maintenance work. No shipped size reduction is assumed.
3. Migrate [flat drag previews](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/src/shell/features/composable-layout/layout-drag-preview.ts#L146),
   edit operations and tests to tree
   paths and instance IDs. Remove the [flat projection](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/src/firefox/toolbar-widgets/controller.ts#L1088),
   parallel index-to-path conversion and unused [v1 editing helpers](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/src/firefox/customize-model.ts#L312).
   Keep v1 parsing, migration, bounded validation and the privileged boundary.
4. Replace the test-only [counter reducer](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/src/app/smoke-state.ts) and
   [its tests](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/tests/frontend-smoke.test.mjs) with a small interaction
   against the real frontend. Keep the existing coverage floors.

## Interaction and lifecycle

These findings have narrower triggers. Reproductions used synthetic inputs
and existing project test doubles. They do not establish frequency on a
live Firefox build.

| Trigger and evidence | Change and regression check |
| --- | --- |
| **Disable all fails partway.** With two loaded fixture extensions, throwing on the first disable leaves both loaded. [The service](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/src/firefox/local-extensions/service.ts#L522) clears restart intent first and aborts the loop. [The UI](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/src/shell/features/local-extensions/LocalExtensionsSection.svelte#L165) then disables retry. | Preserve the request to prevent restoration. Attempt each proven-owned item independently, report partial failure and allow retries for still-active entries. Check native state and restart intent separately. |
| **A non-Top panel stays open.** A Left widget takes [its own edge hold](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/src/shell/features/composable-layout/FirefoxToolbarWidget.svelte#L34). The [close callback](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/src/shell/runtime/mount-shell.ts#L686) releases Top. Replaying the bridge open/close events against the shared controller left Right keyboard reveal blocked in single-panel mode. | Track the edge that owns this invocation, as the tab menu already does. Test close, failed open, replacement, disposal and overlapping holds without clearing unrelated popups. |
| **A bookmark response overwrites newer items.** Collapse a loading folder, reopen it, resolve the second request, then resolve the first. [Deleting the sequence](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/src/app/bookmarks/adapter.ts#L100) lets both requests [reuse 1](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/src/app/bookmarks/adapter.ts#L136). The older result wins. | Use a unique request token per load, scoped to the adapter. Reject late success and late failure after collapse, refresh or disposal. |
| **Cleanup differs on construction failure.** Throwing in `prefs.addObserver` after registration left one [CustomizableUI listener](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/src/firefox/toolbar-widgets/controller.ts#L2354). Disposing just after `onWidgetAdded` left one [refresh timer](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/src/firefox/toolbar-widgets/controller.ts#L1568). | Share one idempotent teardown between failed construction and normal disposal. Cancel the timer and detach listeners before dropping the window. Keep the original failure as the first error. |
| **Shutdown during registry read.** Pause [registry loading](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/src/firefox/local-extensions/service.ts#L258), call [stop](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/src/firefox/local-extensions/service.ts#L605), then resolve the read. The test port retained one listener. | Recheck shutdown after the await and before registering. Assert no post-stop listeners or publications. |

## Further simplifications from source inspection

- **Use actual panel availability.** [Show Bookmarks](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/src/shell/features/composable-layout/BrowserToolWidget.svelte#L111)
  stays actionable with the destination disabled or absent.
  [The reveal function](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/src/shell/App.svelte#L270) checks only the tree.
  Share the [enabled-panel calculation](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/src/shell/runtime/health.ts#L211)
  and use placement-aware [accessible labels](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/src/shell/runtime/edge-app-interactions.ts#L103).
  Test an empty edge, moved Bookmarks and a disabled destination.
- **Share only the common tab geometry.** The [local and external
  drag handlers](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/src/shell/features/tabs/TabStrip.svelte#L1122) repeat
  partition bounds and axis normalization. Factor that calculation into
  a small function beside the existing drag helpers. Retain separate
  insertion rules because only a same-window move removes a source row.
  Exercise horizontal, vertical, pinned and scrolled lists.
- **Make cleanup order explicit once.** [WindowShell](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/profile/chrome/fennevia/content/runtime/WindowShell.sys.mjs#L1530)
  maintains parallel teardown sequences. A throwing stylesheet removal on
  failed mount can skip the rest. Share the cleanup steps locally while
  keeping native recovery first and preserving the causal error.
- **Read each runtime file once per validation pass.** The native
  [distribution check](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/installer/crates/installer-core/src/distribution.rs#L71)
  hashes files that the [release loop](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/installer/crates/installer-core/src/release.rs#L211)
  hashes again. The pinned WebView2 inventory alone totals 710,708,756 bytes
  across 257 files. Measure the cost before changing it. Compare all
  expected paths, sizes and hashes against both manifests and the compiled
  pins. Keep independent verification at each trust boundary and under locks.
- **Reuse target choices within a scan.** The [native scanner](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/installer/src-tauri/src/targets.rs#L119)
  creates fresh tokens for saved pairs after deduplicating paths. The
  [picker](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/installer/ui/App.svelte#L73) then adds duplicate choices.
  Reference the existing scan entries and refresh tokens on the next scan.

## What to retain

Keep the minimal AutoConfig entry, per-window bridge, shared reveal and
focus controller, native Firefox ownership, fail-open health deadline,
installer locks, rollback and independent package verification. These handle
different failure modes. A generic browser SDK, a new event bus or a third
installer layer would add more interfaces without addressing the failures
above.

## Documentation ownership

Keep the tested build and open gaps in [current status](../current-status.md),
step-by-step instructions in the installation guides and release-specific
checks in the dated research records. Link to source inventories instead
of maintaining a second full directory listing. [AGENTS.md](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/AGENTS.md#3-product-and-architecture-invariants)
still describes fixed panel roles. ADR-074 and the
[master plan](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/plans/000-master-plan.md#1-vision) describe those placements as
defaults. Reconcile the project instructions with the accepted widget model
before relying on them for future panel work. Preserve mandatory Top,
the single address editor, native ownership and the shared controller.

## Original review evidence

Local checks passed with Node 24.18.0 and npm 11.16.0. The root coverage
run passed 511 tests, with 89.45% line and 95.95% function coverage for
the configured application and Firefox sources. Two installer frontend
tests, 42 locked Rust workspace tests and the fixed PowerShell 7 list
passed. The artifact scanner accepted all 14 profile files. All 16
installed-source hashes matched the package manifest. The additional
failure cases above were standalone experiments outside the passing suites.

The review traced local imports from the shell, bridge and installer UI
entries and examined the authored runtime, installer, release tooling,
tests and current guidance. Existing research, generated bundles, locks
and vendor sources were treated as evidence or build inputs. This was a
targeted review across subsystems, not a line-by-line certification.
No live browser, real installation, UAC, new release or hardware testing
was performed. The [published release record](firefox-162-0.21.0-beta.1-release-validation.md)
remains the source for browser evidence.

## Implementation follow-up

The working tree now uses one layout tree for rendering, validation,
dragging and editing. The old five Svelte components, flat edit paths and
counter fixture are removed. Version 1 remains a supported input. Nested
lists respect the per-list and total limits independently. A layout that
cannot be represented stays intact until explicit reset. The palette
reserves room for all structural tools within the existing 256-entry limit.
See [layout editing](../../src/firefox/toolbar-widgets/layout-edit.ts),
[transaction handling](../../src/firefox/settings/transaction.ts) and
[renderer tests](../../tests/frontend-smoke.test.mjs).

The [updated installers](../installation.md#4-ownership-and-conflicts)
share a durable package identity. Release approvals are still specific to
the verified distribution. Existing combined records require their exact
release. An explicit Update performs migration. Native Setup still refuses
unregistered one-sided targets and explains the separate PowerShell option.
The GUI derives warnings from verified package data and reuses choices
within a scan. Both validators check the native and outer inventories
against one set of file reads per pass. No trust decision is cached between
passes.

Popup holds now distinguish their owners and match widget events to opaque
handles. Panel availability, focus labels, tab target geometry, bookmark
request ordering, partial extension failure, shutdown and resource disposal
have focused regression coverage. The [CI selection rules](../development-workflow.md#windows-ci)
retain one Windows check, run the two PowerShell hosts concurrently and
avoid compiling Tauri on browser-only changes. Both release preflights are
unchanged.

### Local verification

- `npm run verify` passed on Node 24.18.0 and npm 11.16.0. All 532 tests
  passed. Line coverage was 89.59% and function coverage 95.93% on the
  configured sources. A repeat build preserved the package manifest.
  The production scanner accepted 14 profile files.
- PowerShell 7 and Windows PowerShell 5.1 completed the same 16 static suites
  concurrently on one machine. The saved-location fixture alone serializes
  access to the per-user writer. Installer frontend verification passed
  three tests. Rust 1.99.1 passed format, locked Clippy, all 44 workspace
  tests, the default-member tests and native build. The debug WebView and
  worker completed non-mutating IPC smoke checks under a standard token.
- Windows x64, Firefox 162.0 release, BuildID `20261202184225`. The test
  used a fresh marker-owned program copy and an unregistered profile.
  The first run rejected Marionette context selection with only the CLI
  flag. The harness now supplies the existing test environment opt-in to
  that child only. The landmark assertion was updated for position-based
  labels in both catalogs. All 16 installed hashes matched. Lifecycle,
  second and private windows, native reveal and fallback, Browser Toolbox,
  UI controls, settings transfer, tab drag scrolling and interrupted local
  extension startup passed. Uninstall and stock restart left zero owned
  files or runtime records. Both test targets were removed.
- Before the final popup and layout-status refinements the same pair also
  passed safe start, missing bridge capabilities, missing and throwing
  frontend, bootstrap fail-open and normal extension startup. Those
  failure-injection results belong to the intermediate build.

The last two [Windows CI runs](https://github.com/yutinglia/fennevia/actions/workflows/ci.yml)
examined before these changes took about 8 and 11 minutes. The Rust step
alone took 220 and 310 seconds. The new scopes and parallel PowerShell
execution were checked locally. Hosted duration, physical interaction,
secure-desktop UAC and release publication have not been tested here.

### Follow-up on the draft branch

The [first full PR run](https://github.com/yutinglia/fennevia/actions/runs/51679979632)
at `2e81492` passed in 454 seconds, including 125 seconds for the two
PowerShell hosts together and 236 seconds for Rust. A local comparison
with Rust 1.99.1, four workers, a populated offline registry and separate
fresh targets took 181 seconds with default profiles and 112 seconds
with incremental compilation and debug symbols disabled. Output fell
from 3.6 to 1.6 GiB. These are single measurements of Clippy, test
compilation and build time. Test execution was excluded from the comparison.
The Windows job keeps all checks. It uses the smaller profiles without
adding a build cache or changing local and release profiles.

At `e153fd1` the toolbar controller delegates native reads, palette assembly
and snapshot publication. Failed refreshes revoke stale actions, including
when observer cleanup fails. Private windows suppress ineligible extension
details even if a previously placed button is still in the document.
Tab focus and drag measurement have dedicated tests. Invalid pinned-tab
ordering cancels measurement. Component tests now render the real Svelte
controls. Removing unused CSS, duplicate guards and obsolete translations
contributed to a net reduction of 634 lines under `src/` in this pass.

- All 563 root tests passed with 89.72% line and 96.44% function coverage.
  Type checking, lint, formatting, inventory, build and artifact checks passed.
- On Windows x64 Firefox 162.0 release, BuildID `20261202184225`, all 16
  installed hashes matched before and after the failure scenarios. The
  copied program passed missing bootstrap dependency, safe start with
  valid and broken packages, missing and throwing frontend, and missing
  boundary, bookmarks, downloads, tabs, navigation and Urlbar capabilities.
  Ordinary startup recovered after restoration. Browser Toolbox, second
  and private windows, tab scrolling, controls, settings transfer, panel
  opacity, background-window pointer exit and native dialogs also passed.
- A separate fresh marker-owned profile with the three fixture-only
  rollout preferences enabled passed Mini Window, tab groups, Fire Button
  cancellation and cleanup. Uninstall and stock restart passed. This
  evidence covers the test fixtures only. Physical display, assistive
  technology and secure-desktop UAC checks remain open.

The [Bun evaluation](../../plans/021-bun-tooling-evaluation.md) records
the separate installation and runtime experiments. Tool pins, package
manager and release requirements remain unchanged.
