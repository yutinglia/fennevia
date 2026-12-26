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

## Drag dispatch and window cleanup

The base was `6a6f672`. Both builds used the same
[extended probe](../../tests/firefox-tab-performance-probe.mjs), copied
Firefox build and external sampler described above. Four rounds per size
alternated package order and reversed size order every other round.
Each installation matched all 16 manifest entries. The first series
measured the drag changes. The repeat checked the two larger sizes after
the final changes to listener cleanup and the order of transfer completion.

The tables show medians in milliseconds. Drag start ends when the
receiver appears. Dispatch measures the synchronous event handler.
Frame includes dispatch through the next animation frame. Cycle also
includes the checks and pointer hit test before dispatch, which can
flush pending layout. Warm switch, dispatch, frame and cycle use the
within-run medians first. The slow frame column totals updates taking
over 33 ms across all four runs. All runs passed the pending count,
selection, keyboard focus, original order, health and cleanup checks.

### First series

| Tabs | Build | List | Warm switch | Drag start | Dispatch | Frame | Cycle | Over 33 ms | Close | Peak MiB |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 100 | Base | 278.70 | 30.76 | 44.89 | 0.98 | 15.22 | 16.78 | 7/80 | 223.07 | 810.4 |
| 100 | Updated | 303.37 | 29.66 | 40.11 | 0.82 | 16.05 | 17.14 | 10/80 | 203.39 | 792.6 |
| 500 | Base | 1053.25 | 39.90 | 45.37 | 1.29 | 19.58 | 21.50 | 11/80 | 885.64 | 892.2 |
| 500 | Updated | 1093.83 | 44.97 | 43.57 | 1.01 | 16.40 | 18.69 | 9/80 | 913.52 | 915.1 |
| 1,000 | Base | 2105.02 | 65.52 | 47.94 | 2.08 | 21.39 | 25.50 | 13/80 | 2143.72 | 1039.5 |
| 1,000 | Updated | 1925.27 | 71.06 | 31.94 | 1.35 | 21.16 | 25.39 | 10/80 | 2042.40 | 1015.8 |

### Repeat on the final build

| Tabs | Build | List | Warm switch | Drag start | Dispatch | Frame | Cycle | Over 33 ms | Close | Peak MiB |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 500 | Base | 1101.30 | 41.54 | 33.44 | 1.48 | 21.30 | 23.41 | 11/80 | 905.17 | 871.7 |
| 500 | Updated | 1060.84 | 43.95 | 36.10 | 1.00 | 16.68 | 18.94 | 12/80 | 922.24 | 899.5 |
| 1,000 | Base | 1934.84 | 69.74 | 44.98 | 2.24 | 23.96 | 27.80 | 20/80 | 2208.70 | 1017.5 |
| 1,000 | Updated | 2034.52 | 64.75 | 39.13 | 1.36 | 20.93 | 25.41 | 16/80 | 2002.14 | 1000.5 |

The updated strip only inspects a drag once per in-strip update. The
bridge validates the source and checks native list membership without
mapping all the other rows or constructing a set of them on every event.
A drop still validates the full list. A single transformed insertion line
replaces the preview attribute on every row. This also removes a preview
object cache whose only purpose was to keep row subscriptions stable.

Both series show lower synchronous dispatch time. At 1,000 tabs the
repeat fell from 2.24 to 1.36 ms for dispatch and from 27.80 to 25.41 ms
for the full cycle. Frame times still vary. In the repeat, 16 of 80
updates took over 33 ms. At 100 tabs the frame median increased slightly.
Warm switches took longer at 500 tabs in both series. At 1,000 tabs the
switch and initial list changes reversed direction on repeat. The memory
result also depends on list size. These small samples cannot establish
an overall startup, switching or memory improvement.

Keep the full accessible list for focus, group boundaries and hit testing.
If large sessions still feel slow, measure the layout and paint work
between events before changing how many rows are mounted. These synthetic
updates do not exercise an OS drag, a real browsing session or a physical
display with mixed scaling.

One separate lifecycle run per build reached active UI in 1,828 and
1,333 ms respectively. The 12 edge reveals had medians of 8.16 and
8.43 ms. Five window cycles changed Firefox's reported memory by about
15.3 and 16.5 MiB. Both runs ended the cycles with the same process
count they started with. Longer sessions would be needed to assess retention.

## Tab selection, layout and paint

Compare `20dc9d2` with the selection changes using the same copied
Firefox 162.0.2 build and the [extended harness](../testing-and-recovery.md#synthetic-tab-performance)
for both. Each of four rounds alternated package order and reversed
the size order from the previous round. Verify all 16 installed files
after each package change. The 24 runs used new Firefox processes with
synthetic blank tabs. Times are milliseconds, taking the median within
each run first and then across the four runs. This first series covers shell
selection, the delayed multi-selection notification and trailing
attribute notifications. At this stage a native selection still read
all background rows on the initial `TabSelect` event. A low-memory
preflight paused one round between processes. No timed run was discarded.

### Switching with normal frame scheduling

Warm click ends when the synthetic button click returns. Warm switch
includes that click and ends on the first frame with native selection
and the corresponding accessible state. Native switch uses Firefox's
selected-tab setter directly for six changes. Both routes include
Fennevia. Subtracting them cannot isolate the shell's cost.

| Tabs | Build | First switch | Warm click | Warm switch | Native switch | Drag cycle | Peak MiB |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 100 | Base | 58.83 | 12.34 | 33.37 | 20.92 | 22.00 | 811.00 |
| 100 | Updated | 57.13 | 13.77 | 33.52 | 22.16 | 22.04 | 808.40 |
| 500 | Base | 70.49 | 16.91 | 50.14 | 34.46 | 26.98 | 860.10 |
| 500 | Updated | 69.29 | 16.45 | 50.83 | 39.85 | 24.35 | 869.00 |
| 1,000 | Base | 100.15 | 29.44 | 71.22 | 58.67 | 31.02 | 1011.85 |
| 1,000 | Updated | 94.93 | 26.67 | 71.96 | 54.92 | 29.19 | 1020.70 |

### Separate layout and paint samples

After the drag check, switch six times between the two warm tabs.
Click includes listener setup and synchronous dispatch. Update covers
the following microtask and selection checks. Layout times a single
bounding box read including any style or layout work still pending.
Paint runs from before the click through the first eligible window
[paint notification](../firefox-internals-map.md#event-batching).
It includes the earlier work, focus handling, scheduling and other
window updates. It cannot tell when specific pixels reached a display.
Do not add the medians or compare this forced-layout path with the
normal frame timings above.

| Tabs | Build | Click | Update | Layout | Click to paint notification |
| ---: | --- | ---: | ---: | ---: | ---: |
| 100 | Base | 8.87 | 2.57 | 1.80 | 50.53 |
| 100 | Updated | 8.91 | 2.07 | 1.43 | 49.65 |
| 500 | Base | 18.04 | 8.37 | 2.43 | 69.08 |
| 500 | Updated | 14.40 | 5.92 | 2.50 | 61.41 |
| 1,000 | Base | 30.04 | 13.74 | 4.46 | 94.19 |
| 1,000 | Updated | 26.79 | 10.32 | 3.72 | 87.48 |

The UI update interval and the click-to-paint notification were shorter
in every paired 500- and 1,000-tab run. Median warm switch times with
normal frame scheduling differed by less than a millisecond. The small
synchronous layout read cannot account for the whole delay. An exploratory
change to clip overflow on each row and button showed no clear benefit,
so the existing scrolling and clipping behavior is retained.

The native switch median at 500 tabs rose from 34.46 to 39.85 ms.
A test counting background label reads confirmed that a native
`TabSelect` still rebuilt the whole snapshot. The final change checks
the previous and current native identities and reuses the two-row update
for that case too. Missing or inconsistent identities trigger a full
refresh. A separate test covers simultaneous changes to a third tab.

### Reusing rows for native `TabSelect`

Repeat the larger sizes after extending the two-row update to native
selection. Four more paired rounds used the original base for 16 runs.
Available memory fluctuated, so process launches waited for headroom.
Compare builds within this series. All measured runs passed the health,
pending count, order, selection, keyboard focus and cleanup checks.

| Tabs | Build | Warm switch | Native switch | Update | Layout | Click to paint notification |
| ---: | --- | ---: | ---: | ---: | ---: | ---: |
| 500 | Base | 50.77 | 35.72 | 8.00 | 2.17 | 71.55 |
| 500 | Updated | 51.02 | 36.61 | 6.35 | 2.54 | 86.52 |
| 1,000 | Base | 75.09 | 62.52 | 12.74 | 3.02 | 94.51 |
| 1,000 | Updated | 72.45 | 55.70 | 11.71 | 4.08 | 98.00 |

The 1,000-tab native switch was faster in all four pairs. Its median
fell by 6.82 ms, about 11%. At 500 tabs the difference was under
1 ms in the other direction. The 1,000-tab warm shell switch improved
by 2.64 ms. At 500 tabs its median was nearly unchanged. Synchronous
warm click time increased from 16.27 to 19.16 ms at 500 tabs and from
27.88 to 30.19 ms at 1,000.

Paint notifications took longer in this series, especially at 500 tabs.
That differs from the first series, even though the extra native switch
test runs after paint sampling. Background load and frame scheduling
varied. These observations establish neither a general rendering speedup
nor the cause of the slower samples.

The deterministic gain is avoiding unrelated row reads. The
[bridge tests](../../tests/firefox-tabs.test.mjs) count them and cover
redirected selection, malformed events, multi-selection, stale order
and concurrent label updates. Retain the complete accessible list and
native scrolling. Investigate the interval between DOM updates and
paint under controlled load before changing the rendering model.

## Separating scheduling, layout and animation

The copied Windows x64 Firefox 162.0.2 build was `20261218144139`.
The first series used the installed package from `08b58b7`. A second
series included cancellation of superseded focus requests. The
per-button animation changes were temporary test controls. The shipped
styles are unchanged.

### Method

The workstation also had other work running. To reduce the effects of
load changes, compare conditions **within the same process** and keep
the same two warm buttons, tab order, orientation and window. Use four
condition orders (A B D C, B C A D, C D B A and D A C B). Each condition
appears once in each position. A new process starts each run. The
500-tab results cover four runs and the 1,000-tab results cover two.
All tables report milliseconds unless otherwise specified. Take medians
within each run and then across runs. The first eligible `MozAfterPaint`
reports a window transaction and can include other work. It does not
isolate the cost of painting the selected row.

The first experiment kept the old six fast switches with a bounding box
read. It then compared 32 single switches per run, each following a 230 ms
pause and two animation frames. Run all four orders and then reverse the
sequence. Use the normal style with a synchronous read (A), omit the
read (B), also suppress row background and border transitions (C), and
also suppress the action-button opacity transition (D). The pre-click
frame interval and delay use condition B.

| Tabs | Fast | A | B | C | D | Frame interval | Callback delay |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 500 | 61.27 | 51.58 | 54.05 | 48.20 | 48.01 | 15.89 | 0.97 |
| 1,000 | 93.13 | 71.78 | 68.68 | 68.03 | 67.65 | 15.85 | 0.82 |

The fast sequence was always measured first. Its difference from A can
include warm-up and the preceding drag. Comparing A with B gives little
evidence that the single layout read explains the earlier slowdown.

### Background and border transitions

A separate experiment alternated the existing style (A), no border
transition (B), no background transition (C) and neither color transition
(D). Keep the button opacity and every drag transition intact. After
each pause and two frames, click four times, waiting for a frame and
paint notification between clicks. The first sample measures a settled
switch. The next three measure consecutive switches. Repeat all four
orders, for 64 switches per run. Count `transitionrun` events on the
partition during each sample.

| Tabs | Row transitions omitted | Settled paint | Consecutive paint | Consecutive frame | Transitions started |
| ---: | --- | ---: | ---: | ---: | ---: |
| 500 | None | 46.23 | 45.31 | 35.84 | 14 |
| 500 | Border | 45.25 | 46.72 | 37.36 | 6 |
| 500 | Background | 45.27 | 42.99 | 34.89 | 12 |
| 500 | Both | 44.83 | 44.11 | 38.30 | 4 |
| 1,000 | None | 56.69 | 64.63 | 56.09 | 14 |
| 1,000 | Border | 54.75 | 65.62 | 53.23 | 6 |
| 1,000 | Background | 51.44 | 64.06 | 56.45 | 12.5 |
| 1,000 | Both | 51.16 | 71.21 | 54.60 | 4.5 |

Omitting the border transition cut the event count from 14 to 6 per
consecutive switch. The two paint medians increased slightly. Other
variants changed direction by size or sequence. Keep the visual feedback
and the accessible list. The [performance probe](../testing-and-recovery.md#synthetic-tab-performance)
retains a settled comparison and frame timing. The diagnostic overrides
and temporary event counters were removed.

### Keyboard focus

The focus check initially expected every click to dispatch a new focus
event. An already focused button can receive a focus call without that
event. Checking the active element after the switch exposed a separate
problem. Firefox could move focus to the newly visible browser after the
shell had focused its tab. With 100 and 500 blank tabs, all eight synthetic
arrow presses per run changed selection but lost button focus. In both
runs the selected browser was the active element on all eight matching
`TabSwitched` events. The checked event target is the owning tab panels.
See [Firefox's focus sequence](../firefox-internals-map.md#keyboard-focus-across-a-tab-switch).

The final build passed the eight-key sequence without refocusing the
strip between presses at 100, 500 and 1,000 tabs. The selected button
kept focus after each 230 ms wait. A separate pair of clicks in the
same turn used to focus the first destination briefly. On the updated
build only the last destination received focus.

These are single functional checks under varying host load. They show
the new probe fields, with too few repetitions for a speed comparison.

| Tabs | Pre-click frame interval | Callback delay | Settled next frame | Settled paint | Rapid paint with layout read |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 100 | 14.99 | 2.17 | 32.11 | 67.87 | 51.20 |
| 500 | 15.39 | 0.43 | 46.89 | 58.92 | 68.37 |
| 1,000 | 15.60 | 1.17 | 71.61 | 90.48 | 93.18 |
