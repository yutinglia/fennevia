// SPDX-License-Identifier: MPL-2.0

import { test } from "bun:test";
import assert from "node:assert/strict";

async function workflow(name) {
  const path = new URL(`../.github/workflows/${name}.yml`, import.meta.url);
  return Bun.YAML.parse(await Bun.file(path).text());
}

const codeql = await workflow("codeql");
const release = await workflow("release");
const { analyze } = codeql.jobs;
const { source, codeql: scan, verify, publish } = release.jobs;

function expression(value) {
  return /^\$\{\{\s*(.*?)\s*\}\}$/u.exec(value)?.[1];
}

test("weekly, manual and reusable CodeQL runs check all three languages", () => {
  assert.deepEqual(Object.keys(codeql.on).sort(), [
    "schedule",
    "workflow_call",
    "workflow_dispatch",
  ]);
  // The reusable caller must not reintroduce scans on branches or pull requests.
  assert.deepEqual(Object.keys(release.on).sort(), [
    "push",
    "workflow_dispatch",
  ]);
  assert.deepEqual(Object.keys(release.on.push), ["tags"]);
  assert.equal(codeql.on.schedule.length, 1);
  assert.match(codeql.on.schedule[0].cron, /^\d+\s+\d+\s+\*\s+\*\s+[0-6]$/u);
  const matrix = analyze.strategy.matrix;
  assert.deepEqual(
    { ...matrix, language: matrix.language.toSorted() },
    {
      language: ["actions", "javascript-typescript", "rust"],
    },
  );
  assert.equal(analyze.strategy["fail-fast"], false);
  for (const job of [source, scan, verify, analyze, ...analyze.steps]) {
    assert.equal(job.if, undefined);
    assert.equal(job["continue-on-error"] ?? false, false);
  }
});

test("each language checks SARIF from the exact commit and ref it analyzed", () => {
  const [checkout, init, analysis, check] = analyze.steps;
  assert.match(checkout.uses, /^actions\/checkout@[a-f0-9]{40}$/u);
  assert.equal(checkout.with["persist-credentials"], false);
  assert.equal(expression(checkout.with.ref), "inputs.commit || github.sha");
  assert.match(init.uses, /^github\/codeql-action\/init@[a-f0-9]{40}$/u);
  assert.equal(expression(init.with.languages), "matrix.language");
  assert.match(analysis.uses, /^github\/codeql-action\/analyze@[a-f0-9]{40}$/u);
  assert.equal(expression(analysis.with.sha), expression(checkout.with.ref));
  assert.equal(expression(analysis.with.ref), "inputs.ref || github.ref");
  assert.equal(analysis.with.category, `/language:${init.with.languages}`);
  assert.equal(
    expression(check.env.SARIF_DIRECTORY),
    `steps.${analysis.id}.outputs.sarif-output`,
  );
  assert.equal(check.shell, "pwsh");
  assert.deepEqual(check.run.trim().split(/\s+/u), [
    "./.github/scripts/check-codeql.ps1",
    "-Directory",
    "$env:SARIF_DIRECTORY",
  ]);
});

test("release scans and verifies the same source in parallel before publishing", () => {
  assert.equal(scan.uses, "./.github/workflows/codeql.yml");
  assert.ok(source.steps.some((step) => step.id === "resolve"));
  for (const key of ["commit", "ref"]) {
    assert.deepEqual(codeql.on.workflow_call.inputs[key], {
      type: "string",
      required: true,
    });
    assert.equal(
      expression(source.outputs[key]),
      `steps.resolve.outputs.${key}`,
    );
    assert.equal(expression(scan.with[key]), `needs.source.outputs.${key}`);
  }
  for (const job of [scan, verify])
    assert.deepEqual([job.needs].flat(), ["source"]);
  assert.deepEqual(publish.needs.toSorted(), ["codeql", "source", "verify"]);
  for (const job of [verify, publish]) {
    const checkout = job.steps.find((step) =>
      step.uses?.startsWith("actions/checkout@"),
    );
    assert.equal(expression(checkout.with.ref), expression(scan.with.commit));
  }
});

test("only the scanner can write security events and only publication can write contents", () => {
  const read = { contents: "read" };
  const scanner = { ...read, "security-events": "write" };
  const allowed = new Map([
    [scan, scanner],
    [analyze, scanner],
    [publish, { contents: "write" }],
  ]);
  for (const flow of [codeql, release]) {
    assert.deepEqual(flow.permissions, read);
    for (const job of Object.values(flow.jobs)) {
      assert.deepEqual(
        job.permissions ?? flow.permissions,
        allowed.get(job) ?? read,
      );
    }
  }
});
