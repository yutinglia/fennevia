# Fennevia Documentation

Use the public guides for installation, the technical references for
current behavior and the research records for evidence tied to a specific
build. Both public guides cover the same release. Most contributor material
is in English. The local extension guide and some decisions are in
Traditional Chinese.

## For users

- [English README](../README.md) — product overview, supported release, basic
  installation, use, limitations, and emergency fallback.
- [繁體中文 README](../README.zh-Hant.md) — complete Traditional Chinese version
  of the public README.
- [Current project status](current-status.md) — reviewed progress snapshot,
  implemented capabilities, validation gaps, support boundaries, and
  recommended next priorities.
- [Current GitHub Releases](https://github.com/yutinglia/fennevia/releases) —
  versioned Windows packages and checksums.
- [Release installation and recovery](../release/INSTALL.md) — the guide bundled
  into each release archive. The recommended entry is `FenneviaSetup.exe`.
- [Complete package lifecycle](installation.md) — detailed install, update,
  repair, disable, enable, uninstall, rollback, and interrupted-operation rules.
- [Native installer build and use](../installer/README.md) — Tauri, offline
  WebView2, saved Firefox/profile locations and independent PowerShell backup.
- [Native installer validation](research/tauri-installer-release-validation.md)
  — automated evidence and remaining manual checks for ADR-095–097.
- [Local extensions](local-extensions.md) — import trusted Firefox-compatible
  folders/XPI/ZIP files, review access, manage restoration, and recover safely.
- [Personal prerelease checklist](testing-and-recovery.md#personal-prereleases)
  — routine checks for the owner and when to do more.
- [0.24.0-beta.1 release validation](research/firefox-162-0.24.0-beta.1-release-validation.md)
  — Windows x64 Firefox 162.0.2 previews, group dragging, keyboard focus and large tab lists.
- [0.23.0-beta.1 release validation](research/firefox-162-0.23.0-beta.1-release-validation.md)
  — Windows x64 Firefox 162.0.2 page actions, tab groups, split views and session restore.
- [0.22.0-beta.1 release validation](research/firefox-162-0.22.0-beta.1-release-validation.md)
  — published package, Windows installer, extension tests and browser checks.
- [0.21.0-beta.1 release validation](research/firefox-162-0.21.0-beta.1-release-validation.md)
  — Windows x64 Firefox 162.0.2 evidence and limitations.
- [0.20.0-beta.1 release validation](research/firefox-159-0.20.0-beta.1-release-validation.md)
  — Firefox 159 evidence, published package and remaining validation limits.
- [Security policy](../SECURITY.md) — supported security-reporting scope and how
  to report a vulnerability privately.

## For contributors

Start with [AGENTS.md](../AGENTS.md) and the affected files. Use the
following references as needed.

1. [Contributing](../CONTRIBUTING.md)
2. [Current project status](current-status.md)
3. [Master plan](../plans/000-master-plan.md)
4. [Shell roadmap](../plans/002-shell-roadmap.md)
5. [Development setup](development-setup.md) — recommended entry:
   `scripts/fennevia.ps1` or `bun run env`
6. [Development workflow](development-workflow.md)
7. [Research playbook](research-playbook.md)

## Current technical documentation

- [0.21 code and design review](research/codebase-review-0.21.md) — findings,
  implementation follow-up and regression checks.
- [Technical overview](technical-overview.md) — current product model,
  engineering status, architecture summary, technology choices, and boundaries.
- [Architecture](architecture.md) — normative runtime, bridge, ownership, and
  data-flow design.
- [Architecture decisions](architecture-decisions.md) — accepted and superseded
  ADRs, including the historical reasoning behind current choices.
- [Firefox internals map](firefox-internals-map.md) — unsupported Firefox APIs,
  DOM, commands, events, ownership, and compatibility obligations.
- [Testing and recovery](testing-and-recovery.md) — focused local checks, Windows CI,
  personal prereleases, full qualification and recovery.
- [Firefox stable-update workflow](firefox-update-workflow.md) — how to validate,
  disable, repair, or update Fennevia around Firefox changes.
- [Firefox 155 compatibility investigation](research/firefox-155-compatibility.md) —
  two reproduced Urlbar regressions, corrected production probes, upstream
  changes, and the other-feature audit on Firefox 155.0.1.

## Security, dependencies, and licensing

- [Security and privacy](security-and-privacy.md)
- [Operational security controls](security-controls.md)
- [Dependency review template](dependency-review-template.md)
- [`docs/dependency-reviews/`](dependency-reviews/) — completed dependency and
  supply-chain records.
- [Licensing and provenance](licensing-and-provenance.md)
- [Third-party notices](../THIRD_PARTY_NOTICES.md)

## Plans and project status

The [master plan](../plans/000-master-plan.md) and
[shell roadmap](../plans/002-shell-roadmap.md) link earlier milestones to
current design decisions. Browse [all plans](../plans/) or start with a topic.

| Topic | Plans |
| --- | --- |
| Foundations | [Bootstrap](../plans/001-bootstrap-spike.md), [security](../plans/003-security-foundation.md), [module boundaries](../plans/007-codebase-modularization.md) |
| Browser controls | [Toolbar](../plans/004-single-line-toolbar-ui-ux.md), [widget mirror](../plans/005-topbar-widget-mirror.md), [Urlbar suggestions](../plans/008-native-urlbar-suggestions.md), [native popup placement](../plans/012-adaptive-native-popup-placement.md) |
| Layout editor | [Customize](../plans/006-customize-mode.md), [widget trees](../plans/009-composable-widget-layout.md), [dragging](../plans/010-customize-mode-drag-ux.md), [inspector](../plans/011-floating-widget-inspector.md), [palette and guide](../plans/014-customize-palette-and-layout-guide.md) |
| Panel behavior | [Panel placement](../plans/013-configurable-panel-dodge-and-horizontal-features.md), [narrow windows](../plans/015-narrow-window-four-panel-ui-ux.md), [URL editing and padding](../plans/016-urlbar-editing-and-container-padding.md), [defaults and backdrop](../plans/017-owner-default-layout-and-customize-backdrop.md) |
| Settings and distribution | [Settings transfer](../plans/018-settings-import-export.md), [Windows installer](../plans/019-native-gui-installer.md), [local extensions](../plans/020-local-extension-loader.md) |
| Development tooling | [Bun migration and verification](../plans/021-bun-tooling-evaluation.md) |
| Update options | [Self-update research and proposed Windows flow](../plans/022-self-update.md) (TODO, on hold) |

## Historical research and validation records

[`docs/research/`](research/) contains milestone-specific research, failures,
source pins, environment records, and real-Firefox evidence. These files are
historical evidence: later architecture is documented through current plans,
ADRs, and normative docs rather than by rewriting old observations.
