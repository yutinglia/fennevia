import assert from "node:assert/strict";
import { mkdtemp, rm, rmdir } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";

import { svelte } from "@sveltejs/vite-plugin-svelte";
import { render } from "svelte/server";
import { build } from "vite";

test("the composable widget renderer uses the correct controls, icons and native handoffs", async (t) => {
  // Compile the production widget tree for server rendering without starting a dev server.
  const outDir = await mkdtemp(path.resolve("node_modules/.fennevia-widget-"));
  const entry = path.join(outDir, "widget.mjs");
  t.after(async () => {
    await rm(entry, { force: true });
    await rmdir(outDir);
  });
  await build({
    configFile: false,
    logLevel: "error",
    publicDir: false,
    plugins: [svelte()],
    build: {
      ssr: "src/shell/features/composable-layout/ProjectWidget.svelte",
      outDir,
      emptyOutDir: false,
      rolldownOptions: { output: { entryFileNames: "widget.mjs" } },
    },
  });
  const { default: ProjectWidget } = await import(pathToFileURL(entry).href);
  /** @param {string} id */
  const widget = (
    id,
    { widgetStyle = "", customizeOpen = false, bookmarksEdge = "" } = {},
  ) =>
    render(ProjectWidget, {
      props: {
        browserTools: {
          snapshot: () => ({
            applicationMenu: true,
            extensions: true,
            settings: true,
            siteInformation: true,
            protections: true,
          }),
        },
        canEdit: true,
        bookmarksEdge: bookmarksEdge || undefined,
        customizeOpen,
        downloads: { snapshot: () => ({ activeCount: 0 }) },
        id,
        localeId: "en",
        widgetStyle,
      },
    }).body;

  for (const [id, icon] of [
    ["back", "back"],
    ["forward", "forward"],
    ["home", "home"],
    ["reload-stop", "reload"],
    ["customize-shell", "customize"],
    ["extensions", "extensions"],
    ["application-menu", "menu"],
    ["settings", "settings"],
  ]) {
    const html = widget(id);
    assert.ok(html.includes(`data-fennevia-firefox-icon="${icon}"`), id);
    assert.match(html, /<button [^>]*aria-label="[^"]+"/u);
  }
  assert.match(widget("application-menu"), /aria-haspopup="menu"/u);
  assert.match(widget("home"), /data-fennevia-action="home"/u);
  assert.doesNotMatch(widget("home"), / disabled=/u);
  assert.match(widget("home", { customizeOpen: true }), / disabled=/u);
  assert.match(widget("show-bookmarks"), / disabled=/u);
  assert.doesNotMatch(
    widget("show-bookmarks", { bookmarksEdge: "bottom" }),
    / disabled=/u,
  );
  const launcher = widget("address-launcher", {
    widgetStyle: "with-site-status",
  });
  assert.match(
    launcher,
    /data-fennevia-trust-status=[\s\S]*data-fennevia-address-launcher=/u,
  );
  assert.match(launcher, /aria-controls="fennevia-address-popup"/u);
  assert.doesNotMatch(
    launcher,
    /<input|data-fennevia-(?:connection|protection)-status/u,
  );
  assert.doesNotMatch(
    widget("address-launcher", { widgetStyle: "address-only" }),
    /data-fennevia-trust-status/u,
  );
});
