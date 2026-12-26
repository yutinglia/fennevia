// SPDX-License-Identifier: MPL-2.0

// Run each size in a fresh marker-owned Firefox process. Timings include
// Firefox's own work and the shell. No process records or session data leave
// the chrome sandbox. Memory can be sampled independently by the launcher.
export async function runTabPerformanceProbe(client, count) {
  if (![100, 500, 1000].includes(count))
    throw new Error("FENNEVIA_TAB_PERFORMANCE_COUNT");
  const evidence = await client.execute(
    `
    const count = arguments[0];
    return (async () => {
      const { SessionStore } = ChromeUtils.importESModule(
        "moz-src:///browser/components/sessionstore/SessionStore.sys.mjs"
      );
      const { PrivateBrowsingUtils } = ChromeUtils.importESModule(
        "resource://gre/modules/PrivateBrowsingUtils.sys.mjs"
      );
      const check = (ok, code) => {
        if (!ok) throw new Error("FENNEVIA_TAB_PERFORMANCE_" + code);
      };
      const root = document.documentElement;
      const healthy = () => root.hasAttribute("data-fennevia-active") &&
        root.hasAttribute("data-fennevia-healthy") && !root.hasAttribute("data-fennevia-failed");
      const now = () => window.performance.now();
      const deadline = now() + 80000;
      const frame = () => new Promise((resolve, reject) => {
        const token = window.requestAnimationFrame(stamp => {
          window.clearTimeout(timer);
          resolve(stamp);
        });
        const timer = window.setTimeout(() => {
          window.cancelAnimationFrame(token);
          reject(new Error("FENNEVIA_TAB_PERFORMANCE_FRAME_TIMEOUT"));
        }, 5000);
      });
      const until = async (test, code) => {
        const end = Math.min(now() + 10000, deadline);
        do {
          await frame();
          check(healthy(), "HEALTH");
          if (test()) return;
        } while (now() < end);
        throw new Error("FENNEVIA_TAB_PERFORMANCE_" + code);
      };
      check([100, 500, 1000].includes(count) && healthy() &&
        !PrivateBrowsingUtils.isWindowPrivate(window) && gBrowser.openTabs.length === 1 &&
        gBrowser.selectedTab.isEmpty && !gBrowser.selectedTab.pinned &&
        Services.prefs.getBoolPref("browser.sessionstore.restore_on_demand", false) &&
        Services.prefs.getBoolPref("browser.sessionstore.restore_tabs_lazily", false), "FIXTURE");
      const panel = document.querySelector('#fennevia-shell-left-root [data-fennevia-edge-panel="left"]');
      const strip = panel?.querySelector('[data-fennevia-tab-partition="regular"]');
      check(strip, "TAB_STRIP");
      const rows = () => strip.querySelectorAll("button[data-fennevia-tab]");
      const receiver = () => panel.querySelector("[data-fennevia-tab-drag-receiver]");
      const reveal = async () => {
        if (window.getComputedStyle(panel).opacity !== "1") {
          window.dispatchEvent(new KeyboardEvent("keydown", {
            bubbles: true, cancelable: true, altKey: true, ctrlKey: true, shiftKey: true, key: "ArrowLeft",
          }));
        }
        await until(() => window.getComputedStyle(panel).opacity === "1", "REVEAL");
      };
      const settle = () => new Promise(resolve => window.setTimeout(resolve, 230));
      const median = times => {
        const sorted = [...times].sort((a, b) => a - b);
        return (sorted[Math.floor((times.length - 1) / 2)] + sorted[Math.floor(times.length / 2)]) / 2;
      };
      const round = value => Math.round(value * 100) / 100;
      let tabs;
      let result, closeStart;
      try {
        await reveal();
        const state = JSON.stringify({ windows: [{ selected: 1, tabs: Array.from(
          { length: count }, () => ({ entries: [{ url: "about:blank" }], index: 1, userContextId: 0 })
        ) }] });
        const start = now();
        SessionStore.setWindowState(window, state, true);
        await until(() => {
          if (!tabs && gBrowser.openTabs.length === count) tabs = Array.from(gBrowser.openTabs);
          return tabs && rows().length === count && strip.scrollHeight > strip.clientHeight;
        }, "LIST");
        const initialListMs = round(now() - start);
        const pendingCount = tabs.filter(tab => tab.hasAttribute("pending")).length;
        check(pendingCount >= count - 2 && gBrowser.selectedTab === tabs[0], "LAZY");
        await reveal();
        const switches = [], clicks = [];
        // The first selection wakes one lazy tab. Later samples reuse only
        // those two tabs so the remaining browsers stay unmaterialized.
        for (const index of [1, 0, 1, 0, 1, 0]) {
          const button = rows()[index];
          const before = now();
          button.click();
          clicks.push(now() - before);
          await until(() => gBrowser.selectedTab === tabs[index] &&
            button.getAttribute("aria-selected") === "true", "SWITCH");
          switches.push(now() - before);
          check(button.tabIndex === 0 && rows()[1 - index].tabIndex === -1, "ROVING_FOCUS");
        }
        await reveal();
        strip.scrollTop = 0;
        await frame();
        const source = rows()[0];
        const rect = source.getBoundingClientRect();
        const origin = { x: rect.left + 8, y: rect.top + 8 };
        const transfer = new DataTransfer();
        const send = (node, type, { x, y }) => node.dispatchEvent(new DragEvent(type, {
          bubbles: true, cancelable: true, view: window, dataTransfer: transfer,
          clientX: x, clientY: y, screenX: window.mozInnerScreenX + x, screenY: window.mozInnerScreenY + y,
        }));
        const updates = [];
        const frames = [];
        const cycles = [];
        let dragStartMs;
        try {
          const dragStart = now();
          send(source, "dragstart", origin);
          await until(receiver, "DRAG_START");
          dragStartMs = round(now() - dragStart);
          const bounds = strip.getBoundingClientRect();
          const x = bounds.left + bounds.width / 2;
          for (let i = 0; i < 20; i++) {
            // Hit testing can flush layout left by the previous update.
            // Keep the original measurements and time that work too.
            const cycleStart = now();
            check(now() < deadline && healthy(), "DRAG_BUDGET");
            const y = bounds.top + bounds.height * (i % 2 ? 0.65 : 0.35);
            const target = document.elementFromPoint(x, y);
            check(target && target === receiver(), "DRAG_RECEIVER");
            const before = now();
            const accepted = !send(target, "dragover", { x, y });
            updates.push(now() - before);
            check(accepted, "DRAG_UNHANDLED");
            await frame();
            const end = now();
            frames.push(end - before);
            cycles.push(end - cycleStart);
          }
        } finally {
          send(source, "dragend", origin);
        }
        await until(() => !receiver(), "DRAG_END");
        const finalOrder = gBrowser.openTabs;
        check(finalOrder.length === count && tabs.every((tab, index) => finalOrder[index] === tab), "ORDER");
        // Keep the original switch and drag samples free of forced layout.
        // Measure a separate set of switches between the same two warm tabs.
        await reveal();
        const [first, second] = rows();
        const buttons = [first, second];
        // Preserve the rapid sequence with its synchronous layout read. Then
        // separate clicks long enough for the row transitions to settle and
        // measure the same selection without forcing layout in the probe.
        const rapid = [], settled = [];
        for (const samples of [rapid, settled]) {
          for (const index of [1, 0, 1, 0, 1, 0]) {
            const rest = samples === settled;
            if (rest) await settle();
            const prior = rest ? await frame() : undefined;
            const stamp = await frame();
            const entered = now();
            if (rest) {
              check(Services.focus.activeWindow === window && !panel.inert &&
                window.getComputedStyle(panel).opacity === "1", "SETTLED_PANEL");
            }
            const button = buttons[index];
            const previous = window.windowUtils.lastTransactionId;
            let painted;
            const onPaint = event => {
              if (painted === undefined && event.transactionId > previous &&
                  button.getAttribute("aria-selected") === "true") painted = now();
            };
            const before = now();
            window.addEventListener("MozAfterPaint", onPaint);
            try {
              button.click();
              const clicked = now();
              await Promise.resolve();
              check(gBrowser.selectedTab === tabs[index] &&
                button.getAttribute("aria-selected") === "true" &&
                button.tabIndex === 0 && buttons[1 - index].tabIndex === -1, "DOM_SELECTION");
              const updated = now();
              if (!rest) {
                const rect = button.getBoundingClientRect();
                check(rect.width > 0 && rect.height > 0, "ROW_LAYOUT");
              }
              const measured = now();
              await frame();
              const next = now();
              check(healthy(), "HEALTH");
              if (painted === undefined) await until(() => painted !== undefined, "PAINT");
              samples.push({
                click: clicked - before, update: updated - clicked,
                layout: measured - updated, frame: next - before, paint: painted - before,
                interval: rest ? stamp - prior : 0, late: Math.max(0, entered - stamp),
              });
            } finally {
              window.removeEventListener("MozAfterPaint", onPaint);
            }
          }
        }
        const middle = (samples, key) => round(median(samples.map(sample => sample[key])));
        // Selection from Firefox itself follows a different notification path.
        const nativeSwitches = [];
        for (const index of [1, 0, 1, 0, 1, 0]) {
          const before = now();
          gBrowser.selectedTab = tabs[index];
          await until(() => gBrowser.selectedTab === tabs[index] &&
            buttons[index].getAttribute("aria-selected") === "true" &&
            buttons[1 - index].getAttribute("aria-selected") === "false", "NATIVE_SWITCH");
          nativeSwitches.push(now() - before);
        }
        // A sequence of synthetic keys must work without refocusing the strip between
        // presses. Let Firefox finish each asynchronous switch before checking.
        await reveal();
        await settle();
        first.focus({ preventScroll: true });
        for (const index of [1,0,1,0,1,0,1,0]) {
          const source = buttons[1 - index];
          check(document.activeElement === source, "KEY_SOURCE");
          const key = index === 1 ? "ArrowDown" : "ArrowUp";
          const event = new KeyboardEvent("keydown", {
            bubbles: true, cancelable: true, view: window, key, code: key,
          });
          source.dispatchEvent(event);
          check(event.defaultPrevented, "KEY_HANDLED");
          await until(() => gBrowser.selectedTab === tabs[index] &&
            buttons[index].getAttribute("aria-selected") === "true", "KEY_SWITCH");
          await settle();
          check(document.activeElement === buttons[index] && buttons[index].tabIndex === 0 &&
            buttons[1 - index].tabIndex === -1, "KEY_FOCUS");
        }
        // Two synchronous selections share one render. Only the final tab may
        // receive keyboard focus or open a native focus preview.
        let staleFocus = false;
        const markStaleFocus = () => { staleFocus = true; };
        second.addEventListener("focus", markStaleFocus);
        try {
          second.click();
          check(gBrowser.selectedTab === tabs[1], "BURST_FIRST");
          first.click();
          await until(() => gBrowser.selectedTab === tabs[0] &&
            first.getAttribute("aria-selected") === "true" && first.tabIndex === 0 &&
            second.getAttribute("aria-selected") === "false" && second.tabIndex === -1 &&
            document.activeElement === first, "BURST_FINAL");
          check(!staleFocus, "BURST_STALE_FOCUS");
        } finally {
          second.removeEventListener("focus", markStaleFocus);
        }
        result = {
          count, pendingCount, initialListMs,
          firstClickMs: round(clicks[0]),
          warmClickMedianMs: round(median(clicks.slice(1))),
          firstSwitchMs: round(switches[0]),
          warmSwitchMedianMs: round(median(switches.slice(1))),
          dragSamples: frames.length,
          dragStartMs,
          dragDispatchMedianMs: round(median(updates)),
          dragFrameMedianMs: round(median(frames)),
          dragCycleMedianMs: round(median(cycles)),
          dragFrameMaxMs: round(Math.max(...frames)),
          dragFramesOver33Ms: frames.filter(ms => ms > 33).length,
          selectionClickMedianMs: middle(rapid, "click"),
          selectionUpdateMedianMs: middle(rapid, "update"),
          selectionLayoutMedianMs: middle(rapid, "layout"),
          selectionPaintMedianMs: middle(rapid, "paint"),
          settledIntervalMedianMs: middle(settled, "interval"),
          settledDelayMedianMs: middle(settled, "late"),
          settledFrameMedianMs: middle(settled, "frame"),
          settledPaintMedianMs: middle(settled, "paint"),
          nativeSwitchMedianMs: round(median(nativeSwitches)),
        };
      } finally {
        if (tabs) {
          gBrowser.selectedTab = tabs[0];
          closeStart = now();
          gBrowser.removeTabs(tabs.slice(1), { animate: false, skipSessionStore: true });
        }
      }
      await until(() => gBrowser.openTabs.length === 1 && rows().length === 1 &&
        gBrowser.selectedTab === tabs[0] && !receiver(), "CLEANUP");
      return { ...result, closeMs: round(now() - closeStart), restored: true, healthy: healthy() };
    })();
    `,
    115_000,
    [count],
  );
  const metrics = [
    "pendingCount",
    "initialListMs",
    "firstClickMs",
    "warmClickMedianMs",
    "firstSwitchMs",
    "warmSwitchMedianMs",
    "dragStartMs",
    "dragDispatchMedianMs",
    "dragFrameMedianMs",
    "dragCycleMedianMs",
    "dragFrameMaxMs",
    "dragFramesOver33Ms",
    "selectionClickMedianMs",
    "selectionUpdateMedianMs",
    "selectionLayoutMedianMs",
    "selectionPaintMedianMs",
    "settledIntervalMedianMs",
    "settledDelayMedianMs",
    "settledFrameMedianMs",
    "settledPaintMedianMs",
    "nativeSwitchMedianMs",
    "closeMs",
  ];
  if (
    evidence?.count !== count ||
    evidence.dragSamples !== 20 ||
    evidence.healthy !== true ||
    evidence.restored !== true ||
    Object.keys(evidence).length !== metrics.length + 4 ||
    !metrics.every(
      (key) => Number.isFinite(evidence[key]) && evidence[key] >= 0,
    )
  )
    throw new Error("FENNEVIA_TAB_PERFORMANCE_EVIDENCE");
  return evidence;
}
