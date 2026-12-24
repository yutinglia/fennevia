<!-- SPDX-License-Identifier: MPL-2.0 -->

# Firefox 162 transition and Fennevia 0.21.0-beta.1 validation

## Scope and baseline

Owner request, 2026-12-25. Local candidate only. Public release remains
0.20.0-beta.1. No tag, publication, manual exception or support expansion.
Base `2f6cc36e885c36a81538ed97e728c0f25c59b54b` on
`codex/firefox-162-compatibility`, package manifest SHA-256
`a7ffe09c223b8e7a8d451fdeabe3b574a263c1405e6ec4fd9fd61628b23d851d`.
Windows x64 build 26300, en-US release, separate marker-owned copies and
unregistered profiles. Stock Verify -RequireCleanEnvironment passed on both.
No pre-existing AutoConfig, policy, profile extension or customization.
No cache clearing, daily-use profile or in-place browser update.

| Firefox | BuildID | Git release | application.ini stamp |
| --- | --- | --- | --- |
| 159.0.1 | 20261102144711 | 6181e6b5f28a8fbae1d5c3ef6f6626b5a2180213 | 7b34a03a910d0385299f4a9f27aa585a786862d8 |
| 162.0.2 | 20261218144139 | 240969af5975604545e2a230c17bcb3868808f45 | b9752a64d66f3a56ba7c6ae2811da23650f41a50 |

[Product details](https://product-details.mozilla.org/1.0/firefox_versions.json)
and [release notes](https://www.firefox.com/en-US/firefox/162.0.2/releasenotes/)
checked on 2026-12-25. The new win64/en-US installer matched Mozilla's
SHA512SUMS and passed Mozilla Authenticode verification before extraction.

## First causal evidence

Before editing, the original 0.20 package passed the lifecycle and Browser
Toolbox Inspector test on 162.0.2. No unexpected first-party script error or
causal JavaScript stack was observed in the console collection. Both defects
reproduced in the working shell. Open Customize > Widgets after startup.
Generic built-in tiles increased from 1/31 on 159 to 8/32 on 162. The unused
widgets have no connected node. All eight native Fluent labels resolve with
the existing bounded resources. The 159 Firefox View fallback was already stale.
Decoding all 46 distinct FirefoxIcon URIs in chrome failed only for pause
on 162. The moved URI works there but fails on 159.

- [Bug 2080727](https://bugzilla.mozilla.org/show_bug.cgi?id=2080727),
  [Firefox change](https://github.com/mozilla-firefox/firefox/commit/67d3e22f48b7ea4c305585b344be3ccdf604b6f2):
  Firefox 160 removed CustomizableUI.getLocalizedProperty and migrated the
  history, find, developer, forget, zoom and edit labels to browser.ftl.
  Compared the release CustomizableUI and CustomizableWidgets modules,
  browser.ftl, firefoxView.ftl and miniWindow.ftl with installed omni.ja.
  Searchfox firefox-release CustomizableUI revision
  `dc5e15d9be7e8ee3fc4de7b010fbc7a06a9a07f2` also lacks the method.
- [Bug 2088635](https://github.com/mozilla-firefox/firefox/commit/1f59e5ab2cdf6481b0e316350c8b62bacba5630c):
  toolkit/themes/shared/minimal-toolkit.jar.inc.mn retained pause-fill.svg
  through Firefox 161. Firefox 162 moves the mapping to toolkit/themes/moz.build.
  Native videocontrols.css and pictureinpicture/player.css moved with it.

## Compatibility canaries

Previous pins are in [the 157 comparison](firefox-157-compatibility.md).
Checked master heads, current directories, commits, issues and pull requests
with gh. No upstream implementation or asset was copied.

| Repository | Head and date | Applicability |
| --- | --- | --- |
| alice0775/userChrome.js | 2a0f15df251816dd9737b91180488139d07b12da, 2026-09-30 | Previously b19a30208a8e83862b931e3b98caf39b24ff46f5. The 159 find-wrap script's IO service fix and #101 subscript handling do not affect our ESM. |
| MrOtherGuy/fx-autoconfig | dfdab5684faffc112b76ccb1d8cab7f75da0102c, 2026-07-23, unchanged | config.js still registers a manifest and imports boot.sys.mjs. Actor and subscript handling is loader-specific. #110 is a closed LibreWolf timing report. |
| xiaoxiaoflood/firefox-scripts | a898ac59fb0ca3886c0c46b184fdbc037c83c037, 2025-02-10, unchanged | installation-folder/config.js and chrome/utils/chrome.manifest provide generic mappings. #411 concerns another installer. |
| aminomancer/uc.css.js | 88514013ddc375f4770f4a35d8d07a91d6dd7d8f, 2026-01-06, unchanged | utils/chrome.manifest includes broad overrides. #137 concerns Settings styling. No loader change selected. |

## Minimum changes

ADR-099 keeps the existing fixed Fluent map, native action path and bounded
per-window localization. The two-bar paused status is original geometry.
No new browser mapping, persistent state, executable network access or
native UI ownership was introduced. The console no longer guesses 153/154
when a source-tree preview supplies no tested-version metadata.

The browser harness left a losing 20-second exit timer pending after a
successful quit. The exit callback now cancels that timer, and expiry removes
the listener. The deadline and termination policy are unchanged.

The npm audits found 16 root entries and one installer entry. See the
[tooling review](../dependency-reviews/firefox-162-build-tools.md).
Generated ShellApp, styles and bridge changed by -254, +45 and -600 bytes
respectively versus 2f6cc36. Installed files remain 2 program and 14 profile.
Candidate package manifest SHA-256
`124ac09517740632268add6e2e2db69950d69177ee97dd19557570ba9be9de3e`.

## Local source gates

Windows 11 Pro x64 26300, Ryzen 9 9950X3D, 16 GiB, 96 DPI, Balanced.
Node 24.18.0/npm 11.16.0 through nvm-windows, pinned Rust 1.99.1.
All Firefox checks below use marked copies and dedicated test profiles.
MOZ_REMOTE_ALLOW_SYSTEM_ACCESS=1 is confined to test processes.
Run the commands in [the update workflow](../firefox-update-workflow.md)
and [test procedure](../testing-and-recovery.md) with explicit copied targets.

- npm ci --ignore-scripts --no-fund in both projects, npm audit in both,
  npm run verify, npm --prefix installer run verify, cargo fmt --all --check,
  cargo clippy --locked --workspace --all-targets -- -D warnings,
  cargo test --locked --workspace, cargo build --locked --workspace and
  node scripts/dependency-inventory.mjs from installer passed.
  Root 511/511, line coverage 89.45%, function coverage 95.95%.
  Installer frontend 2/2, Rust 42/42. The initial format check flagged
  release-config.json. Applied Prettier and reran successfully.
- tests/firefox-window-lifecycle.mjs --browser-toolbox passed on the 159
  baseline and 162 candidate. Existing, second and private windows, five
  shell roots, edge actions, tabs, navigation, bookmarks, downloads, trust,
  resize/maximize/minimize/fullscreen/customize, native access and cleanup
  passed without unexpected first-party script errors.
- On 162, --urlbar-provider-probe, --urlbar-suggestions-probe,
  --tab-drag-scroll-probe, --panel-style-probe, --ui-controls-probe,
  --settings-transfer-probe, --background-panel-probe and --native-dialog-probe
  passed. The new palette test observed 32 built-ins, zero generic names,
  eight matching localized labels and all 65 distinct fixed shell, Trust and
  pinned built-in images decoded. Three paused fixture rows had nonzero
  glyph widths and nonempty paths. The new unused-widget unit fixture
  failed before the mapping fix and passed after it.
- On a fresh 162 profile only, enabled the three feature flags documented in
  the test procedure via temporary user.js entries, then restored the file.
  --native-widgets-probe passed adding Mini Window, tab groups and Fire Button
  through Customize, running the Mini Window selection UI and cancelling it,
  opening and closing the native groups view, opening the anchored Firefox
  Fire Button panel and pressing Cancel. The layout and native areas were
  restored and Fennevia remained active. No deletion or tab content capture.
  This verifies available widget handoffs, not rollout defaults.
- tests/firefox-session-restore.ps1 passed on the 159 baseline and 162 candidate.
  On 162, firefox-frontend-recovery.Tests.ps1, firefox-bridge-recovery.Tests.ps1,
  firefox-shell-recovery.Tests.ps1 and firefox-fail-open.Tests.ps1 passed.
  This covers missing/throwing bundles, six missing bridge capabilities,
  safe start with healthy and broken packages, fatal bootstrap, lazy tabs
  and restoration of exact installed bytes.

## Release decision

Hold publication. Hosted CI/CodeQL, tag and publication are not run.
The following manual and hardware rows remain not run and have no waiver.

- Section 4–7 physical pointer paths across applications, corner combinations,
  full keyboard/IME and screen-reader paths, forced colors, multiple DPI
  settings, high contrast, physical window dragging and first-paint observation.
- Full private and normal prompt/permission matrix, real providers, accounts,
  devices, third-party extensions and earliest network timing. Actual Fire
  Button deletion, replacement-window behavior, Mini Window cropping, and
  the alternate direct-dialog rollout are outside the cancellation fixture.
- Secure desktop UAC and account switching, pristine Windows installation,
  network capture, physical interruption, disk exhaustion and ACL races.
  The automated installer fixtures do not exercise these environments.
- A real browser updater overwriting a live installation is not exercised.
  The controlled transition uses separate copies. No claim for ESR,
  Beta, Nightly, macOS or Linux.

## Follow-up validation before final packaging

PowerShell 5.1 passed the full fixed list in addition to PowerShell 7.
Updated console fallback and release-packaging checks passed. The 162
candidate also passed bootstrap-content-access.mjs with a loopback page
and a fresh screenshot target. A separate --start-maximized launch reached
maximized active state with four edges, three window controls and a clean quit.

The same-build zh-TW installer matched Mozilla SHA512SUMS and Authenticode.
In zh-TW the UI and native-widgets probes passed with 32 named tiles and
all 65 images decoded. With Fire Button enabled for the fixture, native
localization resolved in both windows, the normal palette offered the action,
and the private palette correctly excluded it. Updating the 159 baseline to
0.21 changed five owned files and cleared the remaining generic name (31
built-ins, 65 images decoded). The original probe also queried seven modern
keys not in the older contract. The revised check compares only native keys
available for that API generation and retains the generic-name check.

On fresh copies, firefox-local-extensions-runtime.mjs passed the three-boot
storage, update, cancel, archive, junction, conflict and removal checks.
firefox-local-extensions-startup.mjs passed both normal and --interrupt-install
three-process AutoConfig runs. The manual-bootstrap UI fixture passed its UI
assertions but twice exceeded the 10-second clean exit bound during concurrent
builds. An unchanged retry passed. A direct native install control, a
production startup fixture with background storage and an explicit
fixture-readiness control also passed. This isolates a timing-sensitive test
boundary but does not prove a Firefox or Fennevia shutdown cause.
The UI test now explicitly checks its synthetic extension's boot and install
counters before ordinary shutdown. Neither the 10-second bound nor the
separate immediate-quit test changed.

The initial package at f8d6caa passed the independent double-build preflight,
native IPC, both strict verifiers and optimized transaction example. It is
**superseded** by the [installer advisory update](../dependency-reviews/firefox-162-build-tools.md).
Only test and native installer sources changed after f8d6caa. The browser
package, manifest and generated artifacts are unchanged.

## Performance and controls

Each pair ran three lifecycle --performance-baseline starts. Idle CPU exceeded
500 ms in five seconds on each version, so Disable and --performance-stock-baseline
were repeated on the same pair and Enable restored in finally. The 159 pair used
the published baseline and the 162 pair the new candidate. Other build/test
work overlapped these runs, so treat timing as diagnostic, not a speedup claim.

| Pair/run | Startup ms | Idle CPU ms | Edge p95 ms | Five-cycle memory delta MiB |
| --- | ---: | ---: | ---: | ---: |
| 159 enabled 1 | 2455 | 2118.484 | 25.450 | 1.91 |
| 159 enabled 2 | 2319 | 2399.409 | 25.424 | 25.53 |
| 159 enabled 3 | 2338 | 2497.780 | 19.928 | 33.79 |
| 159 disabled 1 | 2025 | 2293.872 | — | — |
| 159 disabled 2 | 1802 | 2209.493 | — | — |
| 159 disabled 3 | 1733 | 1949.689 | — | — |
| 162 enabled 1 | 1911 | 1976.990 | 16.188 | -13.05 |
| 162 enabled 2 | 2126 | 2098.204 | 16.302 | 5.07 |
| 162 enabled 3 | 2763 | 2102.077 | 25.215 | 15.82 |
| 162 disabled 1 | 2187 | 2039.031 | — | — |
| 162 disabled 2 | 2151 | 2096.021 | — | — |
| 162 disabled 3 | 1869 | 2342.230 | — | — |

Median active startup was 2338 / 2126 ms and median edge p95 was
25.424 / 16.302 ms. Median idle CPU was 2399.409 / 2098.204 ms enabled
and 2209.493 / 2096.021 ms disabled. Both disabled distributions overlap
the enabled runs. No Fennevia-specific idle regression established.
Five normal-window cycles returned to the same process count each time
(11 on 159, 10 on 162), below the joint memory threshold.

## Additional release-source comparison

Compared FIREFOX_159_0_1_RELEASE and FIREFOX_162_0_2_RELEASE via gh and
the local packages. Checked source blobs for nsJSConfigTriggers.cpp,
nsIComponentRegistrar.idl, ManifestParser.cpp, nsChromeRegistry.cpp,
mozJSModuleLoader.cpp, Downloads.sys.mjs and DownloadList.sys.mjs
were unchanged. Inspected changed browser.xhtml/toolbox, Tabbrowser,
UrlbarInputBase, CustomizableUI and session modules. ChromeUtils process
types changed (Bug 2077172), SessionSaver gained schema checks (2088825)
and SessionFile changed its read path (2080840). The measured process
counts alone do not identify a cause. The real restore and performance
fixtures exercise the relevant contracts. Source drift in nsReadConfig.cpp,
nsComponentManager.cpp, IOUtils.cpp, Bookmarks.sys.mjs and nsProfileLock.cpp
was considered alongside actual bootstrap, Places, extension and installer
tests. The vendor preference removal and the list-all-tabs Fluent rename
do not touch a Fennevia lookup. IOUtils added support for encrypted file
operations. The extension service uses the existing unencrypted operations. This is a focused review, not exhaustive upstream diff coverage.
