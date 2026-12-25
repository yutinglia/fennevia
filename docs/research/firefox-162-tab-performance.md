# Large tab lists and native Firefox controls

2026-12-26 (Taipei). Firefox 162.0.2 release en-US, Windows x64, BuildID
`20261218144139`. The copied program came from the signed Mozilla installer
after SHA-512 verification. All runs used an isolated, marker-owned profile.
The [source map](../firefox-internals-map.md#tab-previews-group-drops-and-history)
records Firefox dependencies. [ADR-104](../architecture-decisions.md#adr-104-delegate-previews-and-group-moves-to-firefox)
records the scope and ownership decision.

## Method

Compare the installed package at `b6a5271` with the rebuilt source tree
using the [same harness](../testing-and-recovery.md#synthetic-tab-performance).
These timings cover the tab optimizations before the final sidebar
handoff and explicit removal of preview listeners on unmount.
Verify all 16 installed files against the respective manifest. Each run
starts a new Firefox process. Restore one normal window of 100, 500 or
1,000 synthetic blank tabs, leaving all but the first pending. Time from
the restore request to the first animation frame with every row present
and a scrollable list. This excludes process startup. Select the second
tab once, then alternate between those two tabs five more times. Each
switch ends on a frame with both native selection and the matching
accessible selection state. Send 20 alternating drag updates, cancel,
check the original order and close all but the first tab.

The external Windows sampler sums `PrivateMemorySize64` for processes
whose executable path matches the isolated copy. It sleeps 150 ms
between samples. Peak MiB includes startup, Firefox content processes,
the harness in browser chrome and teardown. A peak can fall between
samples. This cannot isolate shell allocations or show retained memory.
No process list, preview, history row, session payload or tab content
is included in the measurements.

## Results

Medians of three runs per size and build. Times are milliseconds.
The warm switch and drag columns use the median within each run first.
The last frame column counts updates taking over 33 ms out of 20.

| Tabs | Package | List | First switch | Warm switch | Drag handler | Next frame | Frames over 33 ms | Peak MiB |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 100 | Base | 327.78 | 55.84 | 35.84 | 1.05 | 15.49 | 1 | 767.2 |
| 100 | Updated | 281.46 | 49.60 | 30.98 | 0.92 | 15.77 | 2 | 826.4 |
| 500 | Base | 1,818.86 | 121.98 | 55.71 | 1.25 | 20.83 | 3 | 915.5 |
| 500 | Updated | 990.99 | 75.35 | 51.53 | 1.36 | 16.26 | 2 | 942.4 |
| 1,000 | Base | 4,989.33 | 104.03 | 82.85 | 1.09 | 30.49 | 6 | 1,013.9 |
| 1,000 | Updated | 1,887.32 | 165.49 | 65.06 | 1.90 | 22.26 | 3 | 1,046.5 |

At 1,000 tabs the updated list took 1.82–1.96 seconds against 4.50–5.08
seconds in the repeat baseline. An earlier baseline series on the same host
had medians of 195, 1,233 and 3,824 ms. The table uses a fresh deployment
of the base immediately before the last optimization and final series to
reduce the effect of changing host load. Both series support the large-list
improvement. The 100-tab result is sensitive to timing variation.

The first switch at 1,000 tabs varied from 81 to 178 ms in the updated
build. Its median and the synchronous drag handler time increased, while
warm switches and time to the next drag frame improved. Long frames remain
possible. The median of the slowest drag frame per run was 135 ms in the
updated build and 174 ms in the base at that size. Peak private memory
remained higher at all three sizes. Recheck cold selection and memory before
drawing conclusions about loaded sites. These samples are diagnostic and
are unsuitable as CI thresholds.

## Why these changes

Firefox inserts restored rows before a burst of synchronous tab events.
Projecting the entire list once per event repeatedly paid for the same
work. The bridge now waits one microtask for that burst. It also reconciles
the final order once for a multi-tab move. Ordinary single-row updates
validate order and selection before reading only the changed row. A group,
split or unexpected structural change takes the full projection path.

An intermediate build reused immutable rows by position. Closing a tab
then invalidated every following row. The median sampled peak for 1,000
tabs reached 1,191 MiB in that build. Reusing validated rows by local
identity also preserves them across moves and closes. The application
reuses only copies whose input and nested records are frozen.

Drag geometry stays relative to the scrollable partition. The strip reuses
the captured selection and derives per-row shifts and drop hints so that
unaffected rows can skip DOM changes. Keep the full list for now. Removing
off-screen rows would also need to preserve keyboard traversal, focus,
variable-height headings, collapsed groups and edge scrolling.

## Browser checks

- Firefox opened its own preview on pointer hover and visible keyboard
  focus. Pointer exit, Escape and tab close dismissed it. This checks the
  panel and its anchor without inspecting the image.
- A dwell drop invoked Firefox's group editor. Cancel restored the tabs.
  A local selection joined an existing group. A heading moved in both
  directions and into a second normal window with its split intact.
  Dissolving the group mid-drag originally removed the heading before
  drag end and left the target blocked. The source now rechecks membership
  and cancels the transfer. Both windows remained usable in the rerun.
- Firefox's existing History widget opened the native panel at the
  project button. Recently Closed Tabs restored the one local fixture.
  There is no second history list or added persistence.
- On the default horizontal layout a sidebar command made the launcher
  visible to Firefox while the shell still collapsed it. The existing
  native reveal now follows explicit launcher requests in hide-on-close
  mode. A visibility-only check exposed the native toolbar after a
  vertical-to-horizontal switch and on restart. Firefox retains the
  logical launcher state across those transitions. The shell now waits
  for a widget request before revealing an already open launcher. Both
  Firefox View and Sidebar commands skip the 800 ms wait for a popup
  when no panel is involved. Closing the sidebar then pressing Escape
  immediately returned focus to the original page.
- Repeating the launcher toggle after closing Firefox View exposed a
  second problem. A captured child unload had disabled the native UI
  observer's work. Limiting teardown to the owning window restored
  automatic hiding without an extra keypress.

The [widget and drag checks](../testing-and-recovery.md#source-checkout-previews-group-dragging-and-firefox-widgets)
use synthetic input. They do not cover physical cross-monitor gestures,
screen readers, actual thumbnail appearance, loaded sites, representative
extensions or sustained use. Keep monitoring drag frame outliers and
memory on larger, mixed sessions before considering virtualization.
