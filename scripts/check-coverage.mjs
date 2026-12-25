// SPDX-License-Identifier: MPL-2.0
import { file } from "bun";

const minimum = 80;

// Bun gates each file independently and its text summary averages percentages.
// Preserve the project-wide floors by adding the underlying LCOV counts.
/** @param {string} lcov */
export function checkCoverage(lcov) {
  const files = new Set();
  const scopes = new Set();
  let functions = 0;
  let called = 0;
  let lines = 0;
  let covered = 0;

  for (const record of lcov.trim().split(/\r?\n(?=TN:)/u)) {
    const [title, source, found, hit, ...rows] = record.split(/\r?\n/u);
    const [lf, lh, end] = rows.splice(-3);
    if (title !== "TN:" || !source || end !== "end_of_record")
      throw new Error("Missing or incomplete Bun coverage record");

    const path = source.replaceAll("\\", "/");
    const match =
      /^SF:src\/(app|firefox)\/(?:[\w-][\w.-]*\/)*[\w-][\w.-]*$/u.exec(path);
    const key = path.toLowerCase();
    if (!match || key.endsWith(".d.ts") || files.has(key))
      throw new Error("Unexpected or duplicate coverage source");
    if (rows.length) scopes.add(match[1]);
    files.add(key);

    const total = Number(/^FNF:(\d+)$/u.exec(found)?.[1]);
    const hits = Number(/^FNH:(\d+)$/u.exec(hit)?.[1]);
    if (
      !Number.isSafeInteger(total) ||
      !Number.isSafeInteger(hits) ||
      hits > total
    )
      throw new Error("Invalid function coverage counts");
    functions += total;
    called += hits;

    let lastLine = 0;
    let executed = 0;
    for (const row of rows) {
      const data = /^DA:(\d+),(\d+)$/u.exec(row);
      const line = Number(data?.[1]);
      const count = Number(data?.[2]);
      if (
        !Number.isSafeInteger(line) ||
        !Number.isSafeInteger(count) ||
        line <= lastLine
      )
        throw new Error("Invalid coverage line data");
      lastLine = line;
      if (count > 0) executed++;
    }
    if (lf !== `LF:${rows.length}` || lh !== `LH:${executed}`)
      throw new Error("Inconsistent line coverage counts");
    lines += rows.length;
    covered += executed;
  }

  if (
    scopes.size !== 2 ||
    !lines ||
    !functions ||
    !Number.isSafeInteger(functions)
  )
    throw new Error("Expected coverage for both src/app and src/firefox");
  const linePercent = (100 * covered) / lines;
  const functionPercent = (100 * called) / functions;
  return {
    linePercent,
    functionPercent,
    passed: linePercent >= minimum && functionPercent >= minimum,
  };
}

if (import.meta.main) {
  const result = checkCoverage(await file("coverage/lcov.info").text());
  process.stdout.write(
    `Overall coverage ${result.linePercent.toFixed(2)}% lines, ${result.functionPercent.toFixed(2)}% functions (minimum ${minimum}% each)\n`,
  );
  if (!result.passed) process.exitCode = 1;
}
