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

## Follow-up after PR #140

On the same Firefox build, compare `ea16699` with the selection and
background-close changes. Each of four rounds runs both packages at
all three sizes in separate processes, 24 runs in total. Alternate the
package order and reverse the size order every other round. Verify each
installation against its own manifest. Both packages run the updated
probe with a keyboard focus check after each switch. Compare within this
series only. Absolute times varied substantially between sessions.

Times below are medians in milliseconds. First click is the synchronous
part of first switch. The complete switch includes the frame showing
the new selection. Warm switch and drag frame use the within-run medians
as above. Close covers removing all but the first tab until one row
remains. Peak memory uses the same whole-process sampling method.

| Tabs | Package | List | First click | First switch | Warm switch | Drag frame | Close | Peak MiB |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 100 | Base | 167.08 | 21.83 | 52.07 | 36.68 | 17.34 | 76.67 | 834.75 |
| 100 | Updated | 148.63 | 23.02 | 46.97 | 31.95 | 20.86 | 63.45 | 826.35 |
| 500 | Base | 540.34 | 48.14 | 84.33 | 57.84 | 25.49 | 519.03 | 926.35 |
| 500 | Updated | 486.74 | 32.36 | 76.88 | 44.68 | 20.56 | 319.34 | 867.85 |
| 1,000 | Base | 812.14 | 54.21 | 99.74 | 63.95 | 26.72 | 1634.81 | 999.80 |
| 1,000 | Updated | 786.21 | 45.14 | 95.56 | 61.80 | 27.81 | 851.64 | 980.65 |

Closing 999 tabs improved in every pair, with a 48% lower median.
Closing a plain background tab now checks the survivors' order, selection
and removed handle before reusing their snapshots. Unexpected changes
still trigger a full reconciliation. The adapter validates duplicate IDs
while copying rows and releases its final snapshot on disposal.

The first click at 1,000 tabs took 17% less synchronous time. The
complete first switch improved by about 4%, with overlapping ranges of
83–118 ms and 74–110 ms. Firefox can deliver a later multi-selection
event and lazily initialize a browser. The shell coalesces only events
inside its own synchronous selection call. Each row derives its keyboard
tab index, and a batch of additions gets one highlight animation.

The 1,000-tab peak was about 19 MiB lower, a small change for a sampled
process total. Drag results were mixed. The median frame took longer at
100 and 1,000 tabs and less time at 500. At 1,000 tabs the median number
of frames over 33 ms rose from 4.5 to 5.5 out of 20. These runs do not
establish a general drag or memory improvement.

After checking two more edge cases, repeat one run at each size on the
final build. A native selection redirected to a third tab now publishes
the actual selected row. Hidden additions in collapsed groups no longer
take the highlight from a visible addition. The separate 1,000-tab check
took 95.53 ms for the first switch and 839.43 ms for the bulk close.
All three sizes passed focus, order and cleanup checks.
