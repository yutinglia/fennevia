// SPDX-License-Identifier: MPL-2.0

import assert from "node:assert/strict";
import { test } from "bun:test";
import { setFaviconSource } from "../src/shell/runtime/favicon.ts";

const first = "data:image/png;base64,AA==";
const second = "data:image/png;base64,AQ==";

function image() {
  return {
    writes: [],
    set src(value) {
      assert.equal(this.hidden, true);
      this.writes.push(value);
    },
    removeAttribute(name) {
      assert.equal(name, "src");
      this.writes.push(null);
    },
  };
}

function assertFallback(node) {
  assert.equal(node.hidden, true);
  assert.equal(node.writes.at(-1), null);
  assert.equal(node.onload, null);
  assert.equal(node.onerror, null);
}

test("unchanged favicons stay loaded or pending across unrelated row updates", () => {
  const node = image();
  const icon = setFaviconSource(node, first);
  const pending = node.onload;
  icon.update(first);
  assert.equal(node.onload, pending);
  pending();
  icon.update(first);
  assert.equal(node.hidden, false);
  assert.deepEqual(node.writes, [null, first]);
  icon.destroy();
  assertFallback(node);
});

test("a failed favicon keeps the fallback until its source changes", () => {
  const node = image();
  const icon = setFaviconSource(node, first);
  node.onerror();
  icon.update(first);
  assertFallback(node);
  assert.deepEqual(node.writes, [null, first, null]);
  icon.update(second);
  node.onload();
  assert.equal(node.hidden, false);
  icon.update(undefined);
  assertFallback(node);
  icon.destroy();
});

test("stale callbacks and late updates cannot revive or clear a replaced favicon", () => {
  const node = image();
  const icon = setFaviconSource(node);
  assertFallback(node);
  icon.update(first);
  const { onload, onerror } = node;
  icon.update(second);
  icon.update(first);
  onload();
  onerror();
  assert.equal(node.hidden, true);
  assert.equal(node.writes.at(-1), first);
  const current = node.onload;
  icon.destroy();
  current();
  icon.update(second);
  assertFallback(node);
});
