<!-- SPDX-License-Identifier: MPL-2.0 -->

# Fennevia 0.22.0-beta.1 on Firefox 162

Windows x64 personal prerelease under the
[ADR-100 checklist](../testing-and-recovery.md#personal-prereleases).
This record separates local candidate checks from the published archive.

## Four CodeQL findings

| Original finding | Review and regression coverage |
| --- | --- |
| Windows ACL count and access entry (1 and 3) | The old code checked for null and held the Windows descriptor. The report alone did not establish a dangling pointer. It did interpret the access entry as an allow entry before proving its structure. The verifier now requests the used size and count from Windows, checks the entry bounds and validates the type, mask and complete owner SID. Negative tests cover truncation, inconsistent size, wrong type, mask and trustee. |
| WebView2 registration array (2) | The reported read was in a vendored test. The test now checks both pointers and releases the COM reference and storage separately. The adapter also handles allocation failure and zero-length arrays. The isolated library suite passed 22 tests, including the existing privacy default. |
| Local extension probe (4) | Test requests, fixture identifiers and paths now travel in WebDriver arguments. Regression tests check that changing the data leaves the command source unchanged. No Firefox runtime API was added. |

See the Windows [security descriptor](https://learn.microsoft.com/en-us/windows/win32/api/aclapi/nf-aclapi-getnamedsecurityinfow),
[ACL information](https://learn.microsoft.com/en-us/windows/win32/api/securitybaseapi/nf-securitybaseapi-getaclinformation)
and [allow entry](https://learn.microsoft.com/en-us/windows/win32/api/winnt/ns-winnt-access_allowed_ace)
contracts, the [vendored patch record](../../installer/vendor/webview2-com/FENNEVIA-PATCH.md)
and [CodeQL guidance on script data](https://codeql.github.com/codeql-query-help/javascript/js-bad-code-sanitization/).

The [pull request](https://github.com/yutinglia/fennevia/pull/133) passed
all three language scans. Its aggregate comparison was neutral because
GitHub still expected a historical C# configuration after the last C#
source was retired. On the [merged revision](https://github.com/yutinglia/fennevia/commit/b6faa9bcd6281badd520bb471dce36cf2e480be2),
[Windows CI](https://github.com/yutinglia/fennevia/actions/runs/51798673038)
and [CodeQL](https://github.com/yutinglia/fennevia/actions/runs/51798673028)
passed. The main-branch analyses reported zero results for Actions,
JavaScript/TypeScript and Rust. GitHub marked all four alerts fixed,
with zero open alerts at the release gate. None were dismissed.

## Isolated checks

On 2026-12-25 the candidate ran on Windows 11 x64 build 26300 with a
marker-owned copy of stock Firefox 162.0.2 release, en-US, BuildID
`20261218144139`, source stamp `b9752a64d66f3a56ba7c6ae2811da23650f41a50`.
The installer matched [Mozilla's SHA512SUMS](https://archive.mozilla.org/pub/firefox/releases/162.0.2/SHA512SUMS)
and passed Authenticode verification. No personal profile or extension
was used. All 16 installed files matched the candidate manifest.

- The local extension spike, runtime and UI probes passed on separate
  fresh stock profiles. Installed startup passed normal and interrupted
  installation cases.
- Trusted test actions opened visible pinned, unpinned and overflow popups.
  New tabs, badge-only actions, modifiers and cleanup passed. A cross-window
  drag without a drop released the target for selection and reordering.
- Lifecycle and Browser Toolbox checks covered normal, secondary and
  private windows, native fallback, customization and teardown. The focused
  UI checks covered downloads, bookmarks, window controls and scrolling.
- The local root suite passed 587 tests. PowerShell 5.1 and 7 passed the
  release packaging, installation and workflow tests. The root and installer
  metadata, workspace crates, package manifest and tested release name agree.

## Candidate package

The local ZIP from `0342b88` contained a verified 304-file release tree.
Its SHA-256 was `ef13b8dda85c60b8f440da806590c0c7da6afc1ea73a967d78df9a52d66f4b27`.
This identifies the local candidate only. The publication tag points to
a merge commit with the same Git tree and different release source metadata.

- The packaged WebView loaded under a standard Windows account. Its worker
  authenticated the IPC session and rejected nonexistent targets.
- The native transaction example used a disposable copy, installed 26 entries,
  verified a zero-change Update, disabled and enabled the shell, repaired a
  missing program file with Update, repaired ownership and uninstalled.
  The original inventory was restored.
- The release PowerShell scripts installed onto the marked test pair. With
  the shell frontend removed, Disable and Update restored the exact bytes
  while keeping the shell disabled. A cold start preserved native Firefox
  controls. Enable restored the shell and lifecycle checks passed. Uninstall
  removed 26 entries and a final stock startup found no residue.

## Published prerelease

GitHub [published v0.22.0-beta.1](https://github.com/yutinglia/fennevia/releases/tag/v0.22.0-beta.1)
on 2026-12-25 (Taipei). The annotated tag points to
`b6faa9bcd6281badd520bb471dce36cf2e480be2`, with the same Git tree as
the local candidate.

- Both jobs in the [release workflow](https://github.com/yutinglia/fennevia/actions/runs/51799728829)
  built the package twice, compared the archives and checked the extracted
  inventories. Both jobs produced the same SHA-256. The hosted runners
  skipped native GUI smoke because they ran elevated. Local checks used
  a standard Windows account.
- The workflow verified the two draft asset digests and downloaded both
  files again after publication. A separate local download matched both
  GitHub digests and the checksum file. The archive contained the tagged
  source revision in `RELEASE-MANIFEST.json`. All 303 listed files
  matched their recorded lengths and SHA-256 values.
- The local and hosted archives differed in their release manifests,
  `FenneviaSetup.exe`, `fennevia-installer-worker.exe` and
  `INSTALLER-MANIFEST.json`. The other 300 payload files matched exactly.
  The downloaded package passed strict verification after extraction.
  Its WebView loaded the embedded frontend and its worker authenticated
  IPC and rejected nonexistent targets without writing to Firefox.
  Browser lifecycle and installation transactions used the local candidate.
- The [Windows x64 ZIP](https://github.com/yutinglia/fennevia/releases/download/v0.22.0-beta.1/fennevia-0.22.0-beta.1-windows.zip)
  is 1,011,269,241 bytes. The published
  [SHA-256](https://github.com/yutinglia/fennevia/releases/download/v0.22.0-beta.1/fennevia-0.22.0-beta.1-windows.zip.sha256)
  is `9a1f749a3c6bb967949d66f814873ffce57e77cab64608a4c1129d2922e89f57`.

## Limits

Firefox 153, 154, 157 and 159 retain historical evidence only. No manual
secure-desktop UAC, physical input, IME, screen reader, clean-machine,
network capture or personal third-party extension matrix was run. The
executables remain unsigned. See the [dependency review](../dependency-reviews/2026-12-toolchain.md)
for WebView2 158 and the folder permissions required by later releases.
Keep the complete ZIP for each version and use its own tools for recovery.
