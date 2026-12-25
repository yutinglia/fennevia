# 021 · Evaluate Bun for Windows development

**Follow-up, 2026-12-25.** The owner selected a complete switch after a
second trial on `9a6fea1`. Both test loaders were replaced, native Bun
tests passed the case comparison, and the source sets in the Node and
Bun coverage reports matched. The counts differed, so the new gate checks
aggregate LCOV totals. See [ADR-101](../docs/architecture-decisions.md#adr-101-use-bun-for-javascript-development-and-windows-ci)
and the [Bun 1.5.0 review](../docs/dependency-reviews/bun-1.5.0.md).
The rest of this document preserves the earlier pilot and proposal.

**Proposed, 2026-12-25.** Keep Node 24.18.0 and npm 11.16.0 as the
supported toolchain. A Bun installer pilot is feasible. Adopting it would
require a reviewed change to dependency verification. Replacing the test
runner has separate blockers. No change to Firefox, Vite, Svelte, Rust,
PowerShell, the CI gate or release requirements is part of this proposal.

## What the experiment established

The pilot used an isolated Windows x64 checkout of `2e81492`, the existing Bun
1.4.5 (`a7733435c`) and the pinned Node/npm pair. Results apply to that
revision. Repeat them on the chosen candidate before adoption. The
[Bun 1.5.0 release](https://github.com/oven-sh/bun/releases/tag/bun-v1.5.0)
was available but untested.

| Check | Result |
| --- | --- |
| Import the two npm v3 locks separately | All 188 root and 84 installer name, version and integrity tuples matched. Frozen installs preserved the locks and reported 156 and 52 packages. |
| Keep Node with Bun-installed dependencies | Type checking, all 532 root tests with coverage and three installer tests passed. The installer frontend built. The installer inventory reproduced the existing npm lock record. Its generator still reads the npm lock and cannot validate the Bun lock or its installed tree. |
| Build Firefox assets | Both Node and direct Bun invocation of the three build scripts reproduced the committed package manifest and installed files. All 16 hashes matched. Vite 8.3.8 and Svelte 5.56.9 stayed pinned. |
| Recreate the root inventory | The [inventory generator](../scripts/audit-frontend-dependencies.mjs) found 155 of 156 expected Windows paths. Bun hoisted `yaml@1.10.3` from under `postcss-load-config` and added 11 executable shims under `.bin`. The native file count changed from 2 to 13. The committed-inventory check would fail. |
| Run the two module-hook suites with Bun | [Background focus](../tests/background-surface-focus.test.mjs) and [shell hosts](../tests/shell-hosts.test.mjs) both failed during import. The tested Bun lacked [Node's synchronous module hooks](https://nodejs.org/api/module.html#moduleregisterhooksoptions). No full Bun test run or release preflight was attempted. |

The two installations together took 23.85 s with npm and 24.65 s with Bun
using empty caches. With populated caches and fresh directories the median
of three alternating rounds was 18.99 s with npm and 7.45 s with Bun.
These local samples used manifest-only copies, disabled lifecycle scripts,
excluded audit work, used Bun's copy backend and overlapped other local
validation. They give a reason to investigate repeated local installs.
They cannot predict hosted duration.

In two full Windows runs, the npm install steps took
[7 of 482 seconds](https://github.com/yutinglia/fennevia/actions/runs/51669861486)
and [10 of 676 seconds](https://github.com/yutinglia/fennevia/actions/runs/51663879847).
At about 1.5% of elapsed time, replacing those steps alone offers little
CI benefit. Prioritize Rust and PowerShell work for that goal.

## Proposed sequence

1. **Reproduce the install in isolation.** Pin and review a specific Bun
   binary, its provenance and Windows shims under the
   [supply-chain policy](../docs/security-and-privacy.md#8-dependency-and-supply-chain-policy)
   and [dependency review](../docs/dependency-review-template.md). Use clean,
   disposable checkouts and separate caches. Run the commands below in
   the root and again in `installer/`. Keep both dependency trees separate.
   Require a saved lock before the frozen step. Bun supports
   [in-memory migration](https://bun.com/docs/pm/lockfile) when the lock is
   missing. Explicitly [disable lifecycle scripts](https://bun.com/docs/pm/cli/install)
   and [runtime auto-install](https://bun.com/docs/runtime/auto-install).
   For direct script trials use `bun --no-install --no-env-file <script>`.

   ```powershell
   bun install --lockfile-only --ignore-scripts --no-env-file --linker=hoisted
   if ($LASTEXITCODE -or !(Test-Path -LiteralPath bun.lock -PathType Leaf)) { throw "Missing Bun lock" }
   bun install --frozen-lockfile --ignore-scripts --no-env-file --linker=hoisted --backend=copyfile
   if ($LASTEXITCODE) { throw "Frozen install failed" }
   ```

2. **Prove inventory equivalence before switching package managers.**
   Compare the resolved graph, integrity, platform-specific files, scripts,
   licenses, binary provenance and actual on-disk paths in both trees.
   Exercise mismatched and missing locks, unexpected binaries, tampered
   packages and blocked lifecycle hooks. Review [installer inventory](../installer/scripts/dependency-inventory.mjs)
   and [notice generation](../installer/scripts/notices.mjs) alongside the
   root scanner. Keep existing checks until an equivalent audit catches
   the same findings at moderate severity and fails on errors. Compare
   [Bun audit](https://bun.com/docs/pm/cli/audit) against known fixtures.
   Never accept a changed inventory solely because the build succeeded.

3. **Measure the complete workflow with Node retained.** Use the same
   runner class, alternating clean and populated caches. Include setup,
   cache transfer and audit times. Run the existing lint, type, test,
   coverage, artifact and PowerShell 5.1/7 gates. Check nested npm calls
   in both package scripts, the [console](../scripts/lib/FenneviaConsole.psm1)
   and the [two-tree release preflight](../scripts/release-preflight.ps1).
   In the experimental copy, change the install commands in both source
   trees and verify which tool populated each. `-SkipDependencyInstall`
   still runs npm in the second tree and can hide a failed migration.
   Verify the standalone installer build, notices, worker binding, ZIP
   reproducibility, non-elevated IPC and copied-Firefox recovery. Record
   median end-to-end savings and maintenance cost. Stop here if gains are
   negligible or any safety, licensing or reproducibility check fails.

4. **Decide on adoption separately.** If the evidence supports a switch,
   change the two authoritative locks, tool pins, installer and root
   scripts, cache keys, inventory readers, release checks, setup docs and
   LF rules together. Keep one authoritative lock per tree. Do not add a
   permanent comparison job. Roll back by reverting that change, recreating
   both trees with pinned `npm ci --ignore-scripts` and repeating verification.

Replacing Node is an independent future decision. [Bun's compatibility
guide](https://bun.com/docs/runtime/nodejs-compat#nodetest) describes partial
`node:test` support. Prove hook behavior, discovery, isolation, negative
fixtures and [coverage enforcement](https://bun.com/docs/test/code-coverage)
over the same application and Firefox sources. Both the 80% line and 80%
function floors must reject a failing fixture. Check which executable runs
each CLI and subprocess, since [Bun respects Node shebangs](https://bun.com/docs/runtime).
Keep Node for tests and release tools until parity is demonstrated.
