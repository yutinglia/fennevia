# Development workflow

A direct request is enough. Start with [AGENTS.md](../AGENTS.md), inspect
the relevant implementation and choose the smallest useful check. The
[documentation index](README.md) links to detailed procedures.

## Everyday work

| Change | Start here | Check |
| --- | --- | --- |
| Text, docs or templates | Relevant instructions and examples | Links, syntax and `git diff --check` |
| Fix or feature | Affected module and nearby tests | Focused test or reproduction, then rebuild any changed installed artifacts |
| New or changed Firefox behavior | [Internals map](firefox-internals-map.md) and relevant upstream source | Verify the affected path on a [marked Firefox copy](development-setup.md) before claiming compatibility |
| Privilege, installer, dependency or licensing change | [Security triggers](security-controls.md#13-security-review-triggers), [dependency review](dependency-review-template.md) or [provenance](licensing-and-provenance.md) | Required review, integrity and recovery checks for that boundary |

Keep related fixes together. Mention unrelated follow-ups briefly. Use an
issue for coordination, a plan for sequencing and an ADR for a durable
tradeoff. Existing requirements for dedicated security reviews, overrides,
native hiding and licensing decisions still apply.

Use the current branch for a small related change, or a separate branch
for independent or risky work. Respect repository protections. If a PR is
useful, explain the result, how you checked it and any remaining risk.
Reference existing evidence once. Keep historical records intact.

## Local checks

Use the pinned Node and npm versions. After checkout or a lock change,
install with `npm ci --ignore-scripts --no-fund`. For a small change,
run the relevant test directly. This command checks toolbar labels.

```powershell
node --test tests/firefox-toolbar-widgets.test.mjs
```

Run `npm run build` after changing installed shell or bridge source and
include the generated artifacts and manifest. Never edit installed output
by hand. Use `npm run verify` for broad root checks. Windows CI also covers
PowerShell 5.1 and the [installer](../installer/README.md). Reuse a passing
result when the relevant inputs are unchanged. Keep coverage meaningful.

## Firefox work

Reuse the existing surface and bridge contracts. Keep native handles in the
bridge, validate capabilities and dispose resources. Check focus, keyboard
access, native fallback and cleanup where affected. For a new dependency,
record the relevant build or source path. Consult the [research playbook](research-playbook.md)
when the cause is unclear and the [update guide](firefox-update-workflow.md)
when Firefox changes.

Use `npm run env` to manage the isolated program and profile. After a rebuild,
close the test instance and use the package Update action. Check the installed
bytes and selected target before suspecting cache. Follow the
[cache guidance](development-setup.md#7-stale-state-and-startup-cache)
only for demonstrated stale code. Use Browser Console or Toolbox and the
privacy-safe diagnostics. Never log browsing data or ship temporary probes.

## Personal prereleases

Use the [short checklist](testing-and-recovery.md#personal-prereleases).
For your own machine, use the [local package steps](installation.md#local-prerelease).
You can reuse a verified package without a GitHub release or a separate
waiver for unrun optional checks.

## Publishing when requested

The repository is public. Pushing a matching version tag triggers publication.
Only do this when the owner requests it. Check CI and use an annotated
`v<VERSION>` tag on the intended merged commit. The canonical version is
`package.json`. Use a numbered alpha, beta or rc for a prerelease.

The [release workflow](../.github/workflows/release.yml) checks the exact tag,
rebuilds independently, verifies the extracted inventory and checks both
asset digests before and after publication. Manual dispatch defaults to
rehearsal. Do not move tags, reuse failed drafts or replace published assets.
For a corrected public package use a new version. See the
[packaging guide](installation.md#github-publication) for the full
preflight and recovery procedure.
