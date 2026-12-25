# 022 · Updating Fennevia on Windows

**TODO — on hold since 2026-12-25.** Research is complete. Implementation
is deferred until the owner reopens it. No updater, background task, network
permission, preference or restart hook is enabled by this plan. It covers
Fennevia's own Windows package. Firefox updates and local add-on updates
have different owners.

## Recommendation if reopened

Start with an explicit **Check for updates** action in a separate,
unelevated Windows tool. Offer a verified release, show the download size,
then let the user decide when to quit Firefox and apply it. Add a
once-daily, opt-in check at Windows sign-in only after that flow works.
Keep the existing offline installation and emergency recovery usable.

For notifications today, use GitHub's **Watch → Custom → Releases** on
[the repository](https://github.com/yutinglia/fennevia). This requires
no software changes. [GitHub release notifications](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases)

| Choice | What the user gets | Assessment |
| --- | --- | --- |
| Check GitHub from Firefox at startup | An update prompt inside the browser | Reject under the current security model. Startup must work offline and fail open. A request from the privileged runtime also reveals browser startup timing. |
| Check at Windows sign-in | A notification independent of browser windows | Feasible later with explicit consent, a user-level task and a visible off switch. Sign-in may occur without a Fennevia session. |
| User opens an external checker | Check only on demand, then stage the selected package | Recommended first networked version. It can use the existing release and transaction format without adding a downloader to the privileged runtime or the elevated worker. |
| Track `main` | Early notice of untagged work | Developer comparison only. A changed commit does not mean a new installable build exists. |
| Use Tauri's updater directly | Replace an installed desktop application | Poor fit. Its Windows packages are signed MSI or NSIS installers. Fennevia ships a portable tree and must update a separate Firefox program/profile pair. [Tauri updater](https://v2.tauri.app/plugin/updater/) |

## What the repository actually publishes

At the time of the survey, before 0.22 publication, all 11 public releases
were prereleases. The latest-release endpoint returned 404. The
[0.21 ZIP](https://github.com/yutinglia/fennevia/releases/tag/v0.21.0-beta.1)
was 729,834,272 bytes. Both assets had a digest, the release was mutable,
and the annotated tag was unsigned. The [main CI run for 47e3fe9](https://github.com/yutinglia/fennevia/actions/runs/51795152423)
published no installer artifact. These observations are a snapshot.

The [release workflow](../.github/workflows/release.yml) checks a tag,
rebuilds twice in separate directories, verifies extraction and publishes
an exact ZIP/checksum pair. The [existing CLI and worker](../docs/installation.md)
already validate the selected targets, compare ownership, preview writes,
journal changes and recover. An updater should reuse that transaction.

### Choosing a release

- Query the public [release list](https://docs.github.com/en/rest/releases/releases#list-releases)
  for the fixed repository, `yutinglia/fennevia`. [Latest release](https://docs.github.com/en/rest/releases/releases#get-the-latest-release)
  alone omits prereleases. Stable users see final releases only. Offer the
  beta channel explicitly to prerelease users. Include newer final and RC
  builds in that channel. Keep alpha opt-in separate.
- Reject drafts, missing publication times, mismatched prerelease flags,
  unexpected repository or platform, duplicate or incomplete assets and
  unsupported tags. Follow bounded pagination. If the budget is exhausted
  before the selection is reliable, report an incomplete check.
- Parse the [project version grammar](../scripts/lib/FenneviaRelease.psm1).
  Compare numeric components and prerelease precedence. For example,
  `beta.10` follows `beta.9`, then `rc.1`, then the final version.
  Never sort by publication time or string order. An empty stable channel
  means no stable release is available. An equal version with changed bytes
  needs investigation. No silent channel change or downgrade.
- A developer tool could compare a recorded build revision with a
  [commit SHA](https://docs.github.com/en/rest/commits/commits#get-a-commit).
  The installed ownership record contains a version and source digest,
  not a Git cursor. A source snapshot lacks the complete native distribution.
  [Actions artifacts](https://docs.github.com/en/rest/actions/artifacts#download-an-artifact)
  have their own permissions, retention and temporary URLs. A future
  continuous channel would need separately signed, uniquely versioned
  packages tied to a successful build of that exact commit.

## Approvals and trust

The [master plan](000-master-plan.md), [agent rules](../AGENTS.md),
[security controls](../docs/security-controls.md#13-security-review-triggers)
and [offline installer boundary](../docs/security-and-privacy.md) exclude
automatic update checks today. Before adding a networked feature, open
a dedicated issue, review a threat model and dependency licenses, obtain
explicit owner approval and record the decision in an ADR and the affected
normative documents. Keep the Firefox bootstrap and worker offline.

The first networked milestone should display a link to the fixed release
page. It should not download and run a binary. A ZIP and checksum that
can both be replaced at the same origin detect corruption but do not
independently authenticate the publisher.

Before any automatic download or execution, establish how a previously
trusted client will authenticate new packages. Evaluate
[immutable releases](https://docs.github.com/en/code-security/concepts/supply-chain-security/immutable-releases)
and [build provenance](https://docs.github.com/en/actions/concepts/security/artifact-attestations).
Bind the expected repository, workflow, release commit, channel, version,
file name, length and digest. Treat an annotated tag as metadata, not a
signature. Prefer a maintained update framework with a locally provisioned
trust root, signed targets, versioned snapshots and expiring freshness
metadata. Review key rotation, revocation, stale metadata and recovery
before adoption. [The Update Framework](https://theupdateframework.io/docs/metadata/)

If signing needs additional metadata, revise the current two-asset
publication checks deliberately or serve that metadata separately. An
older installation needs a user-verified bootstrap of the checker. Never
bootstrap trust from the new archive's own verification program.

## Proposed update flow

1. **Check with consent.** Show the selected channel, last successful
   check and available version. Start with manual checks. If later enabled
   at sign-in, check at most once every 24 hours per user with jitter and
   one concurrent check. Do not poll at each browser window or tab. No
   notification should block Firefox startup. Offline and rate-limited
   states must be distinguishable from “up to date”.
2. **Download after confirmation.** Show version, verified source,
   compatibility, disk space requirements and expected bytes. Allow
   “Later” and cancel. Download the complete Windows x64 ZIP to a private
   staging area with a temporary name. Validate the signed metadata and
   bytes before extraction. Bound file sizes, count, expansion and path
   lengths. Reject traversal, collisions, alternate streams and links.
   Reject changes to the archive or staging directory between checks.
3. **Verify before launching anything.** Check the release and installer
   inventories, hashes, version and compatibility. Preserve the previous
   trusted package. Use the new release's own Setup and worker after
   independent authentication. The [old verifier](../installer/crates/installer-core/src/distribution.rs)
   deliberately pins its WebView2 inventory and may reject a newer one.
   Never relax that check to accept a different runtime.
4. **Wait for exit.** Offer “Update after I quit Firefox” with an explicit
   cancel option. Warn about unsaved work and private windows. Recommend
   using Firefox's Exit command. Do not kill processes, change preferences,
   inspect session files or promise session restoration. A second installation
   or a Firefox background task can keep the worker busy. Explain the wait
   and allow retry. [Mozilla session restore](https://support.mozilla.org/en-US/kb/restore-previous-session)
   and [Firefox background updates](https://firefox-source-docs.mozilla.org/toolkit/mozapps/update/docs/BackgroundUpdates.html)
5. **Recheck and apply.** Confirm the Firefox executable and profile
   combination explicitly. Re-evaluate the installed version and target
   identities after the wait and show the new plan. Issue the single-use
   approval only now. The [worker](../installer/crates/platform-windows/src/worker.rs)
   rejects any running Firefox, locks the profile and both targets and
   rechecks the plan. Keep disabled installations disabled. Allow the existing
   separate UAC prompt only after the ordinary access-denied and rollback
   checks. The network client and browser never run elevated.
6. **Offer to reopen.** Wait for a verified commit receipt. Default to
   user-controlled reopening. A later “Reopen Firefox” action may start
   the confirmed executable and profile as the normal user, once, after a
   final identity and process check. If Firefox reopened meanwhile or
   the profile is ambiguous, stop. A blocked, cancelled, interrupted or
   failed update must never trigger an automatic restart loop.

### Data and failure boundaries

Use fixed HTTPS endpoints and an identifying, non-personal user agent.
No cookies, personal tokens, telemetry, profile paths, installed extensions,
browser state or browsing data. GitHub and the download host can still see
the IP address, request time and requested asset. Explain this before opt-in.
Keep only the channel, opt-in, scheduling state, metadata cache and
verified version records locally. Never reuse expired trust metadata. Avoid logging redirect URLs and response bodies.
Remove the optional task and its cache on opt-out.

Cache each response with its ETag and reuse a validated cache on 304.
Budget for the [anonymous rate limit](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api)
of 60 requests per hour per originating IP. An anonymous 304 has no guaranteed
quota exemption. Honor retry delays and reset times on 403 or 429. Back off
with jitter after transient failures. Limit redirects to reviewed HTTPS
destinations and reject any unexpected host. [REST guidance](https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api)
and [asset responses](https://docs.github.com/en/rest/releases/assets#get-a-release-asset)

A cancelled download can discard only its own temporary files. A failed
transaction must use the current rollback and journal rules. If the receipt
is missing or rollback is incomplete, stop and present recovery guidance.
Do not retry writes, fall back to an older network package or delete evidence.
A user's deliberate recovery with a retained verified ZIP is a separate
operation. Preserve [Disable and Uninstall](../docs/installation.md) when
the update server or package is unavailable.

## Delivery plan if approved

| Stage | Deliverable | Exit test |
| --- | --- | --- |
| 0 · Offline validation | Threat model, ADR, endpoint inventory, UX and an offline release-selection trial with recorded metadata | Draft, stable-only, beta, missing assets, duplicate tags, reordered pages, equal versions and rollback cases classify correctly without network or writes. |
| 1 · Notification | Explicit check and a link to the release page | Timeouts, malformed metadata, cache misses, 304, redirects and 403/429 never delay Firefox or expose local data. Opt-out stops requests. |
| 2 · Authenticated staging | Reviewed trust bootstrap, publication verification and private extraction | Reject a wrong repository, key, commit, expired or replayed metadata, bad archive, untrusted executable, insufficient space, interrupted download and unsafe paths before any execution. |
| 3 · Assisted install | New Setup uses existing Update, recovery and optional reopening | Test multiple Firefox windows, concurrent launches, changed targets, declined UAC, lost IPC, partial rollback and restart cancellation on disposable copies. Verify no mutation on stale consent. |
| 4 · Optional scheduling | Opt-in user task with visible status and removal | Test offline startup, duplicate checks, metered connections and uninstall. Confirm no task, data or network activity survives opt-out. |

If reopened, first decide whether a manual release notification is
worth adding beyond GitHub's own notifications. Signing infrastructure,
automatic scheduling and restart consent are separate decisions. No part
of this proposal authorizes implementation.
