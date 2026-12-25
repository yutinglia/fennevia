# Contributing

Fennevia is a personal project built on stock Firefox. A direct request,
short issue or small pull request is enough to get started.

## Getting started

- Read [AGENTS.md](AGENTS.md) and the files relevant to your change.
  For source builds, use the [pinned Bun toolchain](docs/development-setup.md#2-prerequisites)
  and the [local checks](docs/development-workflow.md#local-checks).
- Keep the change focused. Include related fixes and flag unrelated ideas
  briefly. Use an issue or plan when it helps coordinate work.
- For live tests use the [isolated development setup](docs/development-setup.md).
  Changes to native hiding or sensitive functionality still require their
  specific review and recovery evidence.

## Current product boundary

Four floating surfaces provide primary controls at the top, tabs and the
address launcher on one side, bookmarks on the other and optional download
status at the bottom. The two sides can swap. The centered overlay contains
the editable address and search input.

All surfaces are hidden at rest and reserve no permanent browser-content space.
Feature work must reuse #31's hosts, edge triggers, reveal controller, collision
policy, glass tokens, focus/popup behavior, accessibility path, and disposer.

Do not create feature-specific edge triggers, hide timers, z-index systems,
browser-window observers, native-DOM owners, or window-global coordination
flags.

ADR-032's exact active-only descendants are now collapsed at rest, while the
native DOM and complete reveal/fallback remain. Do not broaden native hiding or
remove retained Firefox infrastructure to make a feature appear finished.

## Development requirements

- Keep Firefox internal APIs inside `src/firefox/` or the minimal runtime
  boundary.
- Keep Svelte limited to project-owned XHTML descendants.
- Keep native handles out of application/Svelte state.
- Preserve fail-open native-UI behavior.
- Add deterministic cleanup for every listener, observer, timer, mapping,
  native view/query, stylesheet, framework root, hold, and pending operation.
- Provide a keyboard/focus path for every surface.
- Keep hidden surfaces at zero permanent content size.
- Do not add runtime remote code, CSS, fonts, configuration, analytics,
  telemetry, or update checks.
- Do not log URLs, titles, search/address text, bookmark contents, download
  metadata/paths, profile paths, or private-window browsing state.
- Do not add a Chrome Registry override without a dedicated issue and ADR.
- Do not hand-edit generated artifacts.

## Validation and pull requests

Run a check that exercises the change. [Windows CI](docs/development-workflow.md#windows-ci)
selects automated merge checks from the affected files. For a pull request, say what changed, how it was checked and
any material limitation. Link existing evidence once.
Use the [personal prerelease checklist](docs/testing-and-recovery.md#personal-prereleases)
for owner-use prereleases. Do not claim an unrun test passed.

For a new Firefox dependency, verify the relevant upstream contract and
record the source revision or build. For an unfamiliar regression use the
[research playbook](docs/research-playbook.md). Preserve native ownership,
privacy and recovery. External implementations are references only.
The limits on `yutinglia/my-firefox-custom` in AGENTS.md apply.

## External code, contribution license, and provenance

Fennevia is licensed under MPL-2.0. By intentionally submitting a contribution
for inclusion, you represent that you have sufficient rights and agree to
provide that contribution under MPL-2.0. The project currently requires no CLA
or DCO sign-off. See `LICENSE` and `docs/licensing-and-provenance.md` for the
complete policy.

Before copying code:

- verify repository, file, commit, and license;
- preserve required headers/attribution;
- record source and modifications;
- keep third-party code distinguishable;
- treat unlicensed or unclear code as unavailable.

Add or update `THIRD_PARTY_NOTICES.md` before submitting copied, adapted,
generated-from, vendored, or bundled third-party material. Record the source
repository, exact file or published source unit, commit/tag and integrity,
license/file notice, classification, project paths, modifications, required
attribution/source availability, and update/removal strategy.

Project-authored generated and installed files remain MPL-2.0; included
third-party portions keep their own terms. A distributed generated/minified or
installed-tree artifact must accompany the corresponding preferred source,
canonical `LICENSE`, and applicable notices. The software license does not grant
trademark or endorsement rights.

## Security-sensitive changes

Read `docs/security-and-privacy.md`, `docs/security-controls.md`, and
`SECURITY.md`.

A dedicated review is required for runtime network access, dynamic code
generation, privileged dependencies, content-accessible resources, resource
overrides, new persistence, arbitrary URL/scheme or file actions, security UI
replacement, broader native-UI hiding, installer deletion changes, telemetry,
or custom titlebar/window controls.

Use `docs/dependency-review-template.md` for every dependency addition or
upgrade. Production changes must retain the exact artifact inventory and pass
`scripts/check-production-artifacts.ps1`; findings cannot be silently waived.

These security requirements remain in force during rapid development. Updating
or relaxing them requires explicit project-owner approval recorded in the same
change.
