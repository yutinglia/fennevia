# Current Project Status

[**Fennevia 0.24.0-beta.1**](research/firefox-162-0.24.0-beta.1-release-validation.md)
is a Windows x64 prerelease. It adds Firefox-owned tab previews, group
creation by dragging, multi-tab drops on group headings and whole-group
moves. Arrow-key navigation keeps focus on the selected tab. The History,
Firefox View and sidebar buttons open Firefox's own controls.

The [page and navigation controls](research/firefox-162-native-workflows.md)
include current-page actions, tab search, modified Enter shortcuts and
Firefox's Back/Forward history menu. The address editor marks sponsored
results. Firefox retains ownership of VPN status.

The [tab strip](research/firefox-162-tab-groups.md) supports folded group
previews, drops on group headings, Firefox's group editor and moving split
pairs between windows. `Ctrl+Shift+Home` and `Ctrl+Shift+End` move tabs
within their pinned or regular section.

The [large tab list checks](research/firefox-162-tab-performance.md)
cover restore, switching, dragging and keyboard focus. Unchanged rows
are reused during selection. Paint timings varied with system load.

[0.22.0-beta.1](https://github.com/yutinglia/fennevia/releases/tag/v0.22.0-beta.1)
was published on 2026-12-25 (Taipei). It fixed extension popups and
cross-window drag cleanup and added checks for the offline runtime and
Windows directory permissions. See the [English](../README.md) or
[繁體中文](../README.zh-Hant.md) guide for upgrades and installation.

## At a glance

| Question | Answer |
| --- | --- |
| Which browser was checked? | Stock Firefox 162.0.2 release, Windows x64, BuildID `20261218144139`. |
| Which files do I need? | Use the Windows ZIP and matching checksum from [v0.24.0-beta.1](https://github.com/yutinglia/fennevia/releases/tag/v0.24.0-beta.1). Keep each version together for recovery. |
| Can I install on a different build? | The installer accepts Firefox 153+ after a warning. The [package metadata](../release/release-config.json) also lists historical 153, 154, 157 and 159 builds. This prerelease does not establish support for other versions, channels or operating systems. |
| How do I recover? | Try `Ctrl+Alt+Shift+F12` for native Firefox controls. If necessary close Firefox and use [Disable](installation.md#7-hard-disable-uninstall-and-startup-cache). Keep the original ZIP and use the same installation tool for Enable or one-sided Repair. |

## Implemented product surface

- Four floating edges share reveal, keyboard, focus and popup behavior.
  Top stays enabled. Tabs, bookmarks, the address launcher and download
  status can move between edges. The centered address editor delegates
  provider queries and actions to Firefox.
- Customize supports nested layouts, drag and keyboard placement, a floating
  inspector, appearance and interaction settings, and [settings backup](../README.md#settings-backup).
  The shell has English and Traditional Chinese catalogs.
- The [local extension manager](local-extensions.md) handles trusted
  Firefox-compatible packages. Temporary installation can repeat installation events. The guide
  covers conflicts, interrupted operations and stopping automatic restoration.
- [Setup](../installer/README.md) uses a native worker and bundled WebView2.
  The independent PowerShell console shares saved locations. See
  [installation and recovery](installation.md) for ownership and rollback.
- Firefox owns browser content, permissions, prompts, native panels and the
  complete address bar. A failed health check restores native UI. See the
  [technical overview](technical-overview.md) for how the components interact.

## Validation status

The [0.24 feature tree](research/firefox-162-0.24.0-beta.1-release-validation.md)
passed 765 root tests and browser checks on a copy of Firefox 162.0.2
with a marker-owned profile. The keyboard checks passed at 100, 500 and
1,000 synthetic tabs. The [0.23 record](research/firefox-162-0.23.0-beta.1-release-validation.md)
covers the earlier grouped split restart and recovery rehearsal.

The [0.22 validation record](research/firefox-162-0.22.0-beta.1-release-validation.md)
separates local checks from [publication checks](research/firefox-162-0.22.0-beta.1-release-validation.md#published-prerelease).
The local candidate covered normal and private windows, drag and extension
actions, native fallback, installer transactions and recovery on isolated
copies. It also passed the GUI and worker smoke checks as a standard user.
GitHub marked all four CodeQL alerts fixed on the tagged commit. The
release workflow verified reproducible packaging and public downloads.

Manual work remains for physical input, IME, screen readers, themes and
DPI, first paint, native prompts, representative accounts and extensions,
secure-desktop UAC, clean machines and real updater interruption. See the
[testing guide](testing-and-recovery.md) for the full matrix and ADR-100's
[personal prerelease checklist](testing-and-recovery.md#personal-prereleases).

## Important support boundaries

This experimental shell depends on unsupported Firefox internals. A Firefox
update can break the interface or remove installed program files. Follow
the [update workflow](firefox-update-workflow.md) and use a dedicated
profile. Linux, macOS, ESR, Beta and Nightly remain outside the release scope.
There is no automatic updater, code signing, build attestation, published
SBOM contract or completed independent security audit.

## Review conclusion and recommended priorities

The [review follow-up](research/codebase-review-0.21.md#implementation-follow-up)
describes changes included in 0.22, including shared package identity,
transactional widget edits, legacy layout handling, popup and shutdown
fixes and [focused CI checks](development-workflow.md#windows-ci).
Keep verifying recovery on isolated copies when Firefox changes.
The [Windows self-update proposal](../plans/022-self-update.md) is on hold.
To update, download a release and run Setup.

## Sources of truth

- [Architecture](architecture.md), [decisions](architecture-decisions.md) and
  [Firefox dependencies](firefox-internals-map.md) define the engineering contracts.
- [Master plan](../plans/000-master-plan.md) and [shell roadmap](../plans/002-shell-roadmap.md)
  cover sequencing and historical milestones.
- [Research records](research/) preserve build-specific evidence, including
  [0.22](research/firefox-162-0.22.0-beta.1-release-validation.md),
  [0.21](research/firefox-162-0.21.0-beta.1-release-validation.md),
  [0.20](research/firefox-159-0.20.0-beta.1-release-validation.md),
  [0.19](research/firefox-157-0.19.0-beta.1-release-validation.md) and
  [earlier releases](research/firefox-154-0.18.0-beta.1-release-validation.md).
  The [previous detailed status snapshot](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/docs/current-status.md)
  retains the milestone-by-milestone checklist.
