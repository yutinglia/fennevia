# Firefox 162 group and split workflows

2026-12-26 (Taipei), Windows x64, Firefox 162.0.2 release en-US,
BuildID `20261218144139`. The stock program was copied from the signed
Mozilla installer after checking its SHA-512 digest. Tests used a
marker-owned profile, synthetic inputs and rebuilt production assets.
The [source map](../firefox-internals-map.md#address-navigation-and-tab-handoffs)
pins the Firefox revision and call sites. Run the [isolated checks](../testing-and-recovery.md#source-checkout-page-and-tab-checks)
on a disposable development pair.

## What failed and why

- With a split A/B and ordinary X, selecting B and X and dragging X
  previewed two rows while Firefox moved three. A separate live check
  showed the native selection changing before the shell caught up.
  Firefox sends `TabMultiSelect` on the tab container. The bridge now
  listens there and the strip includes both members of each selected
  split when computing the preview.
- The native new-group editor opened against an anchor with zero height.
  The sequence went from `popupshowing` to `popuphiding` without
  `popupshown`, then Firefox removed the new group. A temporary check
  established that relocating the panel while showing preserves creation.
  Only the exact Firefox creation panel uses this earlier proxy timing.

## Browser results

| Scenario | Observed result |
| --- | --- |
| Group header | Dropping an ordinary tab into a folded group kept it folded. Hover and keyboard previews listed its members. Escape returned focus. Choosing a member activated it. |
| Native commands | Editing the name and colour updated the heading. Firefox reversed a grouped split, separated the panes and ungrouped the tabs without losing members. Creating a new group opened the native editor and cancelling reverted it. |
| Dragging | Cancelling the multi-selected drag restored order and selection. Passing through another window without dropping released the target. A completed transfer preserved the pair order, active second pane and controls in both windows. |
| SessionStore | A normal restart restored the grouped background pair and lazy state. With the frontend bundle temporarily absent, activating one member loaded both native panes. Cleanup restored preferences, package bytes and one blank tab. |

The live transfer used two normal windows. Tests with fake windows cover
rejection of both normal/private crossing directions and partial failures.
Physical dragging, assistive technology, live group saving and deletion,
private-to-private transfers and all DPI combinations remain manual.
No changes were made to the public prerelease or the supported versions.
