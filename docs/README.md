# Fennevia Documentation

This index separates end-user guidance, contributor instructions, current
technical documentation, and historical evidence. The root READMEs intentionally
avoid implementation-level detail. Only the public README is translated into
Traditional Chinese for now; technical and contributor documentation remains in
English.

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
- [0.21.0-beta.1 candidate checks](research/firefox-162-0.21.0-beta.1-release-validation.md)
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
   `scripts/fennevia.ps1` or `npm run env`
6. [Development workflow](development-workflow.md)
7. [Research playbook](research-playbook.md)

## Current technical documentation

- [Current project status](current-status.md) — concise current capability and
  evidence boundary; use this before reading milestone history as present-tense
  product documentation.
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

- [Current project status](current-status.md) — the present-tense summary. It
  does not replace normative plans, ADRs, or testing requirements.
- [Master plan](../plans/000-master-plan.md) — current project-wide goals,
  completed phases, success criteria, and remaining support gates.
- [Shell roadmap](../plans/002-shell-roadmap.md) — the completed MVP sequence and
  ongoing maintenance rules.
- [Bootstrap feasibility plan](../plans/001-bootstrap-spike.md) and
  [security-foundation plan](../plans/003-security-foundation.md) — phase plans
  retained for their decisions and acceptance criteria.
- [Single-line toolbar plan](../plans/004-single-line-toolbar-ui-ux.md) — ADR-037
  implementation boundary, focused automation, and pending real-Firefox matrix.
- [Topbar widget mirror plan](../plans/005-topbar-widget-mirror.md) — ADR-044
  read-only nav-bar mirror, owner-approved privacy relaxation, and pending
  real-Firefox matrix. ADR-045 later supersedes the mirror-as-sole-model.
- [Customize mode plan](../plans/006-customize-mode.md) — ADR-045 Fennevia-owned
  four-edge widget editor, bounded style tokens, and owner-approved
  CustomizableUI adopt/restore writes; ADR-046 localized names and native
  built-in icons; ADR-047 live four-edge drag-and-drop; ADR-054 bounded
  separate in-window/window-leave hide, temporary-reveal, shortcut-tip, and
  edge-trigger settings.
- [Codebase modularization plan](../plans/007-codebase-modularization.md) —
  ADR-053 feature-first source boundaries, compatibility facades, and fixed
  installer implementation inventory.

Current public prerelease is `0.20.0-beta.1`, including local extension management
(ADR-098), native installation (ADR-095–097), portable settings and scoped
scrolling. The previous public release is `v0.19.0-beta.1`. The release has
automated Windows x64 Firefox 159.0.1 BuildID `20261102144711` evidence; see its
release record for exact checks and unrun manual rows. Firefox 153/154/157 evidence
is historical and does not establish current-package compatibility on those builds.

The historical `v0.18.0-beta.1` prerelease follows the planned Windows MVP and
versioned distribution path. Tested Firefox builds are 153.0.4 BuildID
`20260810162159`, 154.0 BuildID `20260812182057`, and 154.0.1 BuildID
`20260824154132`; see
[`docs/research/firefox-154-stable-transition.md`](research/firefox-154-stable-transition.md)
and the
[`0.12.0-beta.1` Firefox 154 release-validation record](research/firefox-154-0.12.0-beta.1-release-validation.md),
plus ADR-048. The installer accepts Firefox 153 and newer after a warning that
later versions may break with no working promise.

## Historical research and validation records

[`docs/research/`](research/) contains milestone-specific research, failures,
source pins, environment records, and real-Firefox evidence. These files are
historical evidence: later architecture is documented through current plans,
ADRs, and normative docs rather than by rewriting old observations.
