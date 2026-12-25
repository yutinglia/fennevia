# Firefox 162 page and tab workflows

Source checkout, 2026-12-26 (Taipei). This record supplements the
[published 0.22 validation](firefox-162-0.22.0-beta.1-release-validation.md).
The published ZIP and compatibility list are unchanged.

## Environment and ownership

Windows x64, stock Firefox 162.0.2 release, BuildID `20261218144139`,
isolated program copy and marker-owned development profile. The
[Firefox source](https://github.com/mozilla-firefox/firefox/tree/240969af5975604545e2a230c17bcb3868808f45)
and [internal dependencies](../firefox-internals-map.md#address-navigation-and-tab-handoffs)
identify the owners of the commands, icons and events. The package was
rebuilt with Bun and checked against the installed file inventory.

The owner approved [ADR-102](../architecture-decisions.md#adr-102-firefox-owned-page-and-tab-actions)
and the [window-local data limits](../security-and-privacy.md#7-user-derived-frontend-data).
The change adds no dependency, network access, storage, permission prompt
replacement, native hiding rule or cross-window payload. Firefox performs
all clipboard, bookmark and session-history operations.

## Isolated checks

Use the [probe procedure](../testing-and-recovery.md#source-checkout-page-and-tab-checks).
The checks run against the production bundles with fixture tabs.

| Check | Observed behavior |
| --- | --- |
| Modified Enter | Alt opened a foreground tab, Alt+Shift opened a background tab and Shift opened a window. The background case retained the original selection and recovered focus. |
| Page actions | A trusted button event opened the native editor. Cancelling restored the unstarred state. Tab search entered Firefox's tabs mode. The split command created a pair. |
| History | Both navigation buttons opened the Firefox menu and released it on dismissal. |
| Tab organization | A group folded with its selected tab still accessible and expanded again. Selecting either pane updated the focused side. Unsplit restored ordinary rows. Home/End respected pinned and regular sections. |
| Dragging | A cross-window pass without a drop released the target for selection and reordering. The preview previously covered a folded group header. A geometry check now measures separation for both header states. |
| Moving a split | Dragging the second pane initially produced `FENNEVIA_FIREFOX_TAB_MOVE_REJECTED` because the expected order counted only one tab. With the full pair included, dragging either side and moving a neighboring tab across the pair preserved the wrapper and active UI. |
| Recovery | The ordinary lifecycle exercised a second window, private browsing, native fallback and teardown. The XHTML-only health gate caught an early inline icon in the address overlay. The final controls use fixed Firefox mask resources. |

## Limits

The checks use synthesized events. No physical drag, IME, assistive
technology or full theme and DPI matrix was run. Unit tests cover
Ctrl+Enter forwarding, unavailable or stale actions, the clean-link
command and sponsored flags. The browser check verifies copy availability
without replacing the user's clipboard. No live sponsored feed, connected
VPN or destructive browsing-data operation was used. History sidebar
drops and custom group editing remain outside this change.
