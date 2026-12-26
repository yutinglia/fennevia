<!-- SPDX-License-Identifier: MPL-2.0 -->

# Fennevia 0.24.0-beta.1 on Firefox 162

This Windows x64 personal prerelease follows the
[ADR-100 checklist](../testing-and-recovery.md#personal-prereleases).
It retains the compatibility list from
[0.23.0-beta.1](firefox-162-0.23.0-beta.1-release-validation.md).

## Browser evidence

The feature tree at `59bfe83` passed [Windows CI](https://github.com/yutinglia/fennevia/actions/runs/51882636175)
and 765 local root tests. Browser checks used a marker-owned profile and
a copy of stock Firefox 162.0.2 release, BuildID `20261218144139`.
Rebuilding for 0.24 changed only `packageVersion` in the browser manifest.
All 16 installed file entries and hashes match that feature tree.

- The [tab and widget checks](firefox-162-tab-performance.md#browser-checks)
  cover native previews, drag-to-create, multi-tab drops, moving groups
  and Firefox's History, Firefox View and sidebar controls.
- The [keyboard checks](firefox-162-tab-performance.md#keyboard-focus)
  covered 100, 500 and 1,000 synthetic tabs. All eight arrow presses per
  size kept focus without manually refocusing. The rapid selection test
  also passed. The paint comparisons do not establish a general speedup.
- The final feature build passed tab preview, navigation, native dialog,
  group, split and cross-window drag checks. The lifecycle check covered
  existing, second and private windows, native fallback and shutdown.
  Startup and exit timeouts under load required isolated reruns of the
  preview, lifecycle and stock-startup checks. All three reruns passed.
  After removal, stock Firefox started without Fennevia records or files.

## Packaging and limits

The [release workflow](https://github.com/yutinglia/fennevia/actions/workflows/release.yml)
checks the annotated tag, runs CodeQL and verifies independent builds.
It compares the assets with the locally built files on the runner before
and after publication. Use the ZIP and checksum from the same
[release](https://github.com/yutinglia/fennevia/releases/tag/v0.24.0-beta.1).
The browser checks above establish no hash for the hosted archive.

The installer executables remain unsigned. Physical input, mixed DPI,
screen readers, native UAC, clean machines, third-party accounts and
private-to-private transfers were not requalified. Earlier Firefox
versions retain historical evidence only. This prerelease adds no
support for other platforms or release channels.
