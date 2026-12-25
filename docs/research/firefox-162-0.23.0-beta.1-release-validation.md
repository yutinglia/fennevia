<!-- SPDX-License-Identifier: MPL-2.0 -->

# Fennevia 0.23.0-beta.1 on Firefox 162

This Windows x64 personal prerelease follows the
[ADR-100 checklist](../testing-and-recovery.md#personal-prereleases).
The browser checks used Firefox 162.0.2 release, BuildID `20261218144139`,
with an isolated program copy and marker-owned profile.

## Browser checks

The [page and navigation checks](firefox-162-native-workflows.md) cover
modified Enter, tab search, the Firefox bookmark editor, split creation and
the Back/Forward history menu. The [group and split checks](firefox-162-tab-groups.md)
cover editing, preview, cancellation, multiselection, moving a pair across
windows, pane reversal and restarting with a grouped split.

The final feature tree at `6cf5ffc` passed `bun run verify` with 653 tests.
Ten live checks included extension popups, scrolling, a second window,
private browsing, native fallback and shutdown. A separate four-process
SessionStore rehearsal restored the group, exercised a missing frontend
and recovered the fixture. All 16 installed files matched the package
inventory. After uninstall, stock startup had no Fennevia records or
owned files. Rebuilding for 0.23 changed only the package version in the
browser inventory. No browser payload hash changed.

## Packaging and limits

Use the [release page](https://github.com/yutinglia/fennevia/releases/tag/v0.23.0-beta.1)
for the ZIP and checksum. The [tag workflow](https://github.com/yutinglia/fennevia/actions/workflows/release.yml)
checks the annotated tag and independent builds, verifies the extracted
inventory and compares asset digests before and after publication. Local
browser checks do not establish a digest for the hosted archive.

The installer executables are unsigned. Manual UAC, clean-machine,
accessibility, theme, DPI and physical input checks remain unrun. The live
transfer used normal windows. Private window separation was checked with
test doubles. Live clipboard changes, third-party accounts, group saving
and deletion, a connected VPN and a live sponsored feed were not exercised.
Earlier Firefox versions retain [historical evidence](firefox-162-0.22.0-beta.1-release-validation.md)
only. The support scope and compatibility allowlist are unchanged.
