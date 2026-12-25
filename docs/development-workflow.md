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

After checkout or a lockfile change, follow the [Bun setup](development-setup.md#2-prerequisites).
The root and [installer](../installer/README.md) have separate dependency trees.
Use `bun run test` for all root tests. For a small change, run the relevant
file directly. This command checks toolbar labels.

```powershell
bun --no-install --no-env-file test --isolate --timeout=15000 ./tests/firefox-toolbar-widgets.test.mjs
```

Run `bun run build` after changing installed shell or bridge source and
include the generated artifacts and manifest. Never edit installed output
by hand. Use `bun run verify` for broad root checks. Reuse passing results
when the relevant inputs are unchanged. Keep coverage meaningful.

### TypeScript and Svelte checks

Both Bun projects pin TypeScript 7.1.2. Run `bun run typecheck` at the root
and `bun run check` in `installer/`. The Svelte checks use the official
content mapper for the components in each project. The root also checks its
tool scripts with the native TypeScript compiler. Keep both configurations
on the same compiler version. The [toolchain review](dependency-reviews/2026-12-toolchain.md)
documents the native packages and their trust boundary.

After a tool is removed, Bun can leave obsolete launchers such as
`tsserver` or `prettier` in either `node_modules/.bin` directory.
If the inventory reports `FENNEVIA_DEPENDENCY_AUDIT_SHIMS_INVALID`, move
the affected generated `node_modules` directory aside. Repeat the
[frozen install](../installer/README.md) in the corresponding project root.

Run `bun run format` at the root to format both projects with Biome.
`bun run format:check` checks the same files without writing. Run either
command in `installer/` to limit it to that frontend. The shared
[Biome configuration](../biome.json) selects source, tests, CSS, Svelte,
build configuration and workflow YAML. Keep generated bundles, dependency
inventories, fixtures and vendored code outside the formatter. Use
`cargo fmt --all` in `installer/` for Rust.

Run `bun run lint` in each project. Keep full Svelte parsing enabled.
The [Firefox boundary tests](../tests/firefox-boundary.test.mjs) exercise
the linter against forbidden imports, globals and properties in both
TypeScript and Svelte.

### Windows CI

[Windows CI](../.github/workflows/ci.yml) runs automatically on pull
requests. Wait for **Frontend and package gates** on the current PR
merge result before merging. A push to `main`, including a PR merge,
does not start another Windows run. CodeQL has separate triggers below.

For a direct push or a merged tree that differs from the tested one,
run `gh workflow run ci.yml --ref main` and check the run's commit.
Manual runs use the full suite. [Change selection](../scripts/ci-scope.mjs)
compares the checked-out PR merge result to its base and includes both
paths of a rename. Missing history, empty diffs and unknown inputs also
run the full job.

| Changed inputs | Checks |
| --- | --- |
| Only unshipped Markdown in the documentation allowlist | Whitespace, project identity, licensing, compatibility record presence and scope tests |
| Browser source, installed files, package manifest or root JavaScript tests, optionally with those docs | Full root checks, both PowerShell hosts, committed rebuild and artifact validation, plus `cargo test --locked` in `installer/` for the core, Windows and worker crates |
| All other changes, including installer, CI, scripts, dependencies and shipped documents | Full root and installer checks, including frontend verification, workspace Rust format, Clippy, tests, native build and dependency inventory |

After any required installer frontend build, the
[Windows check](../.github/scripts/check-windows.ps1) runs both PowerShell
hosts while Cargo prepares the tests with `--no-run`. Full checks also run
rustfmt and Clippy before test compilation. After both hosts and compilation
succeed, CI rebuilds the Firefox package and checks the working tree before
running the Cargo tests. The PowerShell and Rust settings tests contend for
the same per-user writer lock. Keep the native build and inventory write
after these tests.

The disposable Windows job disables Cargo incremental compilation and debug
symbols for the dev and test profiles. Assertions and overflow checks stay
enabled. Local debugging and both publication preflights keep their existing
settings.

### CodeQL

The [CodeQL workflow](../.github/workflows/codeql.yml) uses GitHub's
advanced setup. On pull requests targeting `main` and pushes to `main`,
the [selector](../scripts/ci-scope.mjs) reports Windows scope and Rust
analysis separately. Actions and JavaScript/TypeScript always run. Only an
explicit `rust_codeql=false` from a successful selection omits Rust.

Documentation, browser changes, installer UI sources and the listed frontend
tools and reports can skip Rust analysis. An installer UI or Bun lock change
still requires full Windows CI. Any native input in the same diff restores
Rust analysis, including Cargo metadata, Tauri configuration, build scripts,
vendored Rust and embedded fixtures. Extend the frontend list only after
checking how Rust consumes a file. Restore C# analysis if C# returns.

Missing history, unknown inputs and failed selection trigger all three
analyses. A selection failure still fails the workflow. Weekly runs and
**Run workflow** on the Actions page always scan all three languages. Check
the jobs selected for that run before interpreting a missing language in
GitHub's comparison with the base branch.

Keep [advanced setup](https://docs.github.com/en/code-security/how-tos/find-and-fix-code-vulnerabilities/configure-code-scanning/configuring-advanced-setup-for-code-scanning)
enabled. GitHub's default setup blocks uploads from a custom CodeQL workflow.
Update the two `github/codeql-action` pins together and verify all three
uploads after a change. The action runs only on GitHub's runners and adds
no code to the package.

## Firefox work

Reuse the existing surface and bridge contracts. Keep native handles in the
bridge, validate capabilities and dispose resources. Check focus, keyboard
access, native fallback and cleanup where affected. For a new dependency,
record the relevant build or source path. Consult the [research playbook](research-playbook.md)
when the cause is unclear and the [update guide](firefox-update-workflow.md)
when Firefox changes.

Use `bun run env` to manage the isolated program and profile. After a rebuild,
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
Only do this when the owner requests it. Confirm the release tree matches
the passing PR check or a successful manual Windows run. Use an annotated
`v<VERSION>` tag on the intended merged commit. The canonical version is
`package.json`. Use a numbered alpha, beta or rc for a prerelease.

The [release workflow](../.github/workflows/release.yml) checks the exact tag,
rebuilds independently, verifies the extracted inventory and checks both
asset digests before and after publication. Manual dispatch defaults to
rehearsal. Do not move tags, reuse failed drafts or replace published assets.
For a corrected public package use a new version. See the
[packaging guide](installation.md#github-publication) for the full
preflight and recovery procedure.
