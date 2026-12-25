import assert from "node:assert/strict";
import { test } from "bun:test";

import { countLabel, interpolate, translate } from "../src/app/i18n.ts";
import { en } from "../src/app/messages/en.ts";
import { zhHant } from "../src/app/messages/zh-Hant.ts";
import {
  localizeWidgetLabel,
  localizeWidgetTooltip,
  zoneDisplayName,
} from "../src/shell/locale-ui.ts";

test("English and Traditional Chinese share keys and named placeholders", () => {
  const englishKeys = Object.keys(en).toSorted();
  const traditionalKeys = Object.keys(zhHant).toSorted();
  assert.deepEqual(traditionalKeys, englishKeys);
  const placeholders = (template) =>
    (template.match(/\{[A-Za-z][A-Za-z0-9]*\}/gu) ?? []).sort();
  for (const key of englishKeys) {
    assert.deepEqual(placeholders(zhHant[key]), placeholders(en[key]), key);
  }
});

test("translate interpolates named placeholders and falls back to English", () => {
  assert.equal(interpolate("Hello {name}", { name: "Ada" }), "Hello Ada");
  assert.equal(interpolate("Keep {name}", {}), "Keep {name}");
  assert.equal(translate("unknown", "tab.untitled"), "Untitled tab");
  assert.equal(translate("zh-Hant", "tab.untitled"), "未命名分頁");
  assert.equal(translate("en", "tab.openCount", { count: 3 }), "3 open tabs");
  assert.equal(
    translate("zh-Hant", "tab.openCount", { count: 3 }),
    "3 個開啟的分頁",
  );
  assert.equal(
    translate("zh-Hant", /** @type {never} */ ("tab.missing-key")),
    "tab.missing-key",
  );
  assert.equal(
    countLabel("en", 1, false, "downloads.activeOne", "downloads.activeOther"),
    "1 download active",
  );
  assert.equal(
    countLabel("en", 999, true, "downloads.activeOne", "downloads.activeOther"),
    "999+ downloads active",
  );
});

test("native widget names and tooltips keep Firefox's wording", () => {
  for (const kind of ["built-in", "extension-action"]) {
    for (const label of ["Back", "Home", "Row", "constructor", "__proto__"]) {
      assert.equal(localizeWidgetLabel("zh-Hant", { kind, label }), label);
      assert.equal(localizeWidgetTooltip("zh-Hant", label, "fallback"), label);
    }
    assert.equal(
      localizeWidgetLabel("zh-Hant", { kind, label: "Home", missing: true }),
      "Home（無法使用）",
    );
  }
  assert.equal(localizeWidgetTooltip("zh-Hant", "", "fallback"), "fallback");
});

test("project palette labels, structural widgets and positions are localized", () => {
  for (const [kind, label, expected] of [
    ["project", "Back", zhHant["nav.back"]],
    ["feature", "Tabs", zhHant["widget.tabs"]],
    [
      "feature-companion",
      "Show bookmarks panel",
      zhHant["widget.showBookmarks"],
    ],
    ["container", "Row", zhHant["widget.row"]],
    ["wrapper", "Center", zhHant["widget.center"]],
    ["special", "Flexible space", zhHant["widget.flexibleSpace"]],
    ["separator", "", zhHant["widget.separator"]],
    ["built-in", "Toolbar item", zhHant["widget.toolbarItem"]],
    ["project", "constructor", "constructor"],
  ]) {
    assert.equal(localizeWidgetLabel("zh-Hant", { kind, label }), expected);
  }
  assert.equal(zoneDisplayName("zh-Hant", "bottom"), "底部");
});
