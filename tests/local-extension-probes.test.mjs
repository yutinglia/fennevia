// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";
import { test } from "bun:test";
import { request as requestExtension } from "./firefox-local-extensions-runtime.mjs";
import { waitForFixture } from "./firefox-local-extensions-spike.mjs";
import { MarionetteClient } from "./support/marionette-client.mjs";

// Exercise the real WebDriver command builder without a browser or socket.
function recordCommands(...replies) {
  const commands = [];
  const client = {
    execute: MarionetteClient.prototype.execute,
    async request(name, parameters, timeoutMs) {
      commands.push({ name, parameters, timeoutMs });
      return { value: replies.shift() };
    },
  };
  return { client, commands };
}

test("local extension requests change WebDriver arguments without changing the script", async () => {
  const { client, commands } = recordCommands("preview", "done");
  const prepare = {
    type: "prepare",
    source: "folder",
    title: "A 'quoted' \"fixture\" \\ 雪\nsecond line",
  };
  const confirm = { type: "confirm", token: "fixture-selection" };
  assert.equal(await requestExtension(client, prepare), "preview");
  assert.equal(await requestExtension(client, confirm), "done");
  assert.equal(commands.length, 2);
  for (const [index, value] of [prepare, confirm].entries()) {
    const { name, parameters, timeoutMs } = commands[index];
    assert.equal(name, "WebDriver:ExecuteScript");
    assert.equal(
      parameters.script,
      "return window.fenneviaLocalFixture.bridge.request(arguments[0]);",
    );
    assert.deepEqual(parameters.args, [value]);
    assert.equal(parameters.newSandbox, true);
    assert.equal(timeoutMs, 30_000);
  }
});

test("fixture lookup sends its ID as data and restores chrome context after reading content", async () => {
  const state = { boots: 1, installs: 1 };
  const { client, commands } = recordCommands("about:blank", null, null, state);
  assert.deepEqual(await waitForFixture(client, 3, 1), state);
  const [lookup, content, navigate, read, chrome] = commands;
  const id = "fennevia-local-spike-mv3@example.invalid";
  assert.deepEqual(lookup.parameters.args, [
    "fennevia-local-extension-fixtures",
    { id },
  ]);
  assert.equal(lookup.parameters.script.includes(id), false);
  assert.equal(content.parameters.value, "content");
  assert.equal(navigate.parameters.url, "about:blank");
  assert.deepEqual(read.parameters.args, []);
  assert.equal(chrome.parameters.value, "chrome");
});
