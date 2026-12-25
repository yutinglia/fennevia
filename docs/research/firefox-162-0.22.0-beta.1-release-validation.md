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

## Limits

Firefox 153, 154, 157 and 159 retain historical evidence only. No manual
secure-desktop UAC, physical input, IME, screen reader, clean-machine,
network capture or personal third-party extension matrix was run. The
executables remain unsigned. See the [dependency review](../dependency-reviews/2026-12-toolchain.md)
for WebView2 158 and the folder permissions required by later releases.
Keep the complete ZIP for each version and use its own tools for recovery.
