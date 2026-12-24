<!-- SPDX-License-Identifier: MPL-2.0 -->

# Firefox 162 transition and Fennevia 0.21.0-beta.1 validation

> **Published 2026-12-25 (Taipei).** The [publication record](#published-prerelease)
> supersedes the candidate hold below. The original test limits still apply.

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
operations. The extension service uses the existing unencrypted operations.
This review covered the dependencies listed here.

## Final gate results

Revisions 8939d0e (dependency fixes) and 59f6e63 (test hardening and
record) supersede f8d6caa for packaging. Source for the final candidate:
`59f6e639c949d648717c8709354580ac08c98713`. The installed Firefox code
and package manifest are byte-identical to the ones exercised above.

- Re-ran npm run verify after updating the test scripts. 511 tests,
  PowerShell 7, inventory, rebuild and 14-file scan passed. The Windows
  PowerShell 5.1 fixed list passed. No PowerShell changes followed it.
  Both updated browser test modules passed lint, formatting and typecheck.
- The revised firefox-local-extensions-ui.mjs passed on three fresh 162
  fixtures, including exactly one boot and one install, focus, cancellation,
  confirmation and clean exit. The updated --ui-controls-probe passed on
  both 159 and 162 with zero decode failures and zero generic tiles.
- RustSec re-audit reported zero vulnerabilities and no yanked versions.
  After the crate changes, reran cargo fmt --all --check, locked Clippy
  with warnings denied, cargo test --locked --workspace (42 passed),
  cargo build --locked --workspace and node scripts/dependency-inventory.mjs.
  An initial test build could not replace a running diagnostic example on
  Windows. Waited for the example to restore its synthetic tree and exit,
  then repeated the build and tests successfully. Inventory regeneration
  left the worktree clean.

### Candidate archive

Command from the clean source above, with six Cargo build jobs:

```powershell
pwsh -NoProfile -File scripts/release-preflight.ps1 -OutputDirectory <EMPTY_OUTPUT> -ExpectedTag v0.21.0-beta.1 -SkipDependencyInstall -SkipProjectVerification
```

The flags reuse the verified dependencies and local checks. The script still
builds in independent source and Cargo target trees, checks the WebView2
pin, and verifies the generated archives and manifests. This is a local
candidate, with no annotated tag or public asset.

- Passed. Both ZIPs are 729,831,594 bytes, and both manifests are identical.
  Verified both files against their checksum files. SHA-256:
  `b19bb2dab639242defb42b9561ccb0108429c8a273dae4a243938ce2aa76c10b`.
  Native WebView frontend IPC and authenticated worker smoke passed from
  the Unicode path extraction on a standard token.
- The extracted scripts/verify-release.ps1 passed under PowerShell 7 and
  Windows PowerShell 5.1 (304 files each). INSTALLER-NOTICES names the eight
  updated crates. The browser package manifest digest is unchanged.
- Built the locked, optimized fennevia-platform-windows release-transaction
  example with the new crates and ran it with the exact extracted package
  and pristine en-US 162.0.2. Install 26, unchanged Update 0, Disable 3,
  Enable 3, Update after missing file 1, Repair with absent program
  ownership 4, Uninstall 26. The original file inventory was restored.
- The extracted fennevia-package.ps1 Update recognized Firefox 162 as
  tested. tests/firefox-release-recovery.ps1 passed missing-frontend
  hard-disable, stock start, update, re-enable and full recovered lifecycle.
  The extracted Uninstall removed 26 entries. The --expect-stock run
  verified zero owned residue and no Fennevia records. All test profiles
  and copied programs were removed through the development helper.

### Local cleanup and decision

Automatic approval review rejected deletion of the superseded build staging
directory and the temporary Firefox installer/extraction directory with
only “blocked by policy”. Both remain local. The earlier staging directory
is marked SUPERSEDED. No temporary instrumentation or test profile entered
the package.

**Hold publication** pending the manual gates listed above and hosted
verification. The ZIP digest covers the candidate source exactly. The
subsequent evidence-only commit is outside that package.

## Published prerelease

The owner requested publication after CI passed. ADR-100 applies to this
personal prerelease. The manual and hardware gaps recorded above remain
`not run`. The release covers Windows x64 and the recorded Firefox build.

- [Windows CI](https://github.com/yutinglia/fennevia/actions/runs/51663879847) and
  [CodeQL](https://github.com/yutinglia/fennevia/actions/runs/51663878596) passed on
  `ebb6e7d847b81c44518da443108247d83894567c` before the annotated
  `v0.21.0-beta.1` tag was pushed.
- The [release workflow](https://github.com/yutinglia/fennevia/actions/runs/51665570663)
  verified the tag, built and compared independent archives, verified
  extracted inventories, checked the two draft asset digests and verified
  both downloads after [publication](https://github.com/yutinglia/fennevia/releases/tag/v0.21.0-beta.1).
  Both jobs reported the same archive digest. Both recorded native GUI
  smoke as `not-run` on elevated hosts. The local candidate smoke used
  a standard token.
- An independent `gh release download` check matched the published ZIP to
  the checksum file and both assets to GitHub's SHA-256 digests.
  The ZIP is 729,834,272 bytes. Its SHA-256 is
  `157a694443dfdf810fe684b37ebf1a1060b6566bd3e8c374be605cf4705f4a6d`.

The earlier local ZIP was built from `59f6e63`. Its digest applies only to
that candidate. The subsequent changes through the release tag were documentation
and issue templates. Browser and installer lifecycle checks used the candidate.
