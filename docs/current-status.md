# Current Project Status

The [0.22.0-beta.1 candidate](research/firefox-162-0.22.0-beta.1-release-validation.md)
includes the extension popup and cross-window drag fixes, the native installer
checks and updated development tools. Use the release page to confirm which
packages have been published.

[**Fennevia 0.21.0-beta.1**](https://github.com/yutinglia/fennevia/releases/tag/v0.21.0-beta.1)
is the Windows x64 prerelease published on 2026-12-25 (Taipei). It restores
native widget names in Customize and the paused Downloads indicator on
Firefox 162. Use the [English](../README.md) or [繁體中文](../README.zh-Hant.md)
guide for installation and everyday use.

## At a glance

| Question | Answer |
| --- | --- |
| Which browser was checked? | Stock Firefox 162.0.2 release, Windows x64, BuildID `20261218144139`. |
| Which package was published? | Annotated tag `v0.21.0-beta.1` at `ebb6e7d`. Check the ZIP against its own checksum. The local candidate from `59f6e63` has a different digest. |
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

The [0.21 validation record](research/firefox-162-0.21.0-beta.1-release-validation.md)
separates checks on the local candidate from [publication checks](research/firefox-162-0.21.0-beta.1-release-validation.md#published-prerelease)
on the tag. The candidate covered browser lifecycle, normal and private
windows, focused UI and extension cases, session restore, failure recovery
and installer transactions on isolated copies. The tagged release passed
CI, CodeQL, reproducible packaging and published asset checks. Elevated
build hosts skipped native GUI smoke. A standard-token local run covered it.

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
covers the working tree after 0.21. It includes shared package identity,
transactional widget edits, legacy layout handling, popup and shutdown
fixes and [focused CI checks](development-workflow.md#windows-ci).
The public ZIP remains unchanged. Keep verifying recovery on isolated
copies when Firefox changes and measure the new CI paths on hosted runners.

## Sources of truth

- [Architecture](architecture.md), [decisions](architecture-decisions.md) and
  [Firefox dependencies](firefox-internals-map.md) define the engineering contracts.
- [Master plan](../plans/000-master-plan.md) and [shell roadmap](../plans/002-shell-roadmap.md)
  cover sequencing and historical milestones.
- [Research records](research/) preserve build-specific evidence, including
  [0.20](research/firefox-159-0.20.0-beta.1-release-validation.md),
  [0.19](research/firefox-157-0.19.0-beta.1-release-validation.md) and
  [earlier releases](research/firefox-154-0.18.0-beta.1-release-validation.md).
  The [previous detailed status snapshot](https://github.com/yutinglia/fennevia/blob/476701c59e61cb95c875350237b25d0fd0376ae3/docs/current-status.md)
  retains the milestone-by-milestone checklist.
