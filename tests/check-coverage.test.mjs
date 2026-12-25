// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";
import { test } from "bun:test";
import { checkCoverage } from "../scripts/check-coverage.mjs";

function record(path, lines, covered, functions, called) {
  return [
    "TN:",
    `SF:${path}`,
    `FNF:${functions}`,
    `FNH:${called}`,
    ...Array.from(
      { length: lines },
      (_, index) => `DA:${index + 1},${index < covered ? 3 : 0}`,
    ),
    `LF:${lines}`,
    `LH:${covered}`,
    "end_of_record",
    "",
  ].join("\n");
}

const app = record("src\\app\\group\\sample.ts", 8, 8, 8, 8);
const firefox = record("src/firefox/bridge.ts", 2, 0, 2, 0);

test("coverage uses combined counts and accepts exactly 80% on both metrics", () => {
  assert.deepEqual(checkCoverage((app + firefox).replaceAll("\n", "\r\n")), {
    linePercent: 80,
    functionPercent: 80,
    passed: true,
  });
});

test("line and function floors apply independently before rounding", () => {
  const lines = checkCoverage(app + record("src/firefox/a.ts", 3, 0, 0, 0));
  assert.equal(lines.functionPercent, 100);
  assert.equal(lines.passed, false);
  const functions = checkCoverage(
    app + record("src/firefox/b.ts", 1, 1, 99993, 79992),
  );
  assert.equal(functions.linePercent, 100);
  assert.equal(functions.functionPercent.toFixed(2), "80.00");
  assert.equal(functions.passed, false);
});

test("coverage rejects missing trees, duplicate paths and sources outside the two roots", () => {
  for (const report of [
    "",
    app,
    firefox,
    app + record("src/firefox/empty.ts", 0, 0, 0, 0),
    app + firefox + app.replaceAll("\\", "/"),
    app + firefox + record("tests/helper.mjs", 1, 1, 1, 1),
    app + firefox + record("src/app/../shell/ui.ts", 1, 1, 1, 1),
    app + firefox + record("src/app/types.d.ts", 1, 1, 1, 1),
    record("src/app/x.ts", 1, 1, 0, 0) + record("src/firefox/x.ts", 1, 1, 0, 0),
  ])
    assert.throws(() => checkCoverage(report));
});

test("truncated, malformed or contradictory LCOV cannot satisfy the gate", () => {
  for (const invalid of [
    firefox.replace("end_of_record", ""),
    firefox.replace("FNF:2", "FNF:2x"),
    firefox.replace("FNH:0", "FNH:3"),
    firefox.replace("LF:2", "LF:1"),
    firefox.replace("LH:0", "LH:2"),
    firefox.replace("DA:2,0", "DA:1,0"),
  ])
    assert.throws(() => checkCoverage(app + invalid));
});
