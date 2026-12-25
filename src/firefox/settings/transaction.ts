// SPDX-License-Identifier: MPL-2.0
import {
  serializeComposableCustomizeLayout,
  type ComposableCustomizeLayout,
} from "../customize-layout.ts";
import {
  serializeCustomizePanels,
  serializeCustomizeStyle,
} from "../customize-model.ts";
import { settingsFirefoxIds, type PortableSettings } from "./model.ts";
import { LAYOUT_PREF, NAVBAR_AREA } from "../toolbar-widgets/support.ts";

export const settingsPreferences = [
  "fennevia.customize.layout",
  "fennevia.customize.style",
  "fennevia.customize.panels",
] as const;
export type SettingsPreference = (typeof settingsPreferences)[number];
export type SettingsPreferenceSnapshot = Readonly<
  Record<SettingsPreference, string | null>
>;
export type WidgetPlacement = Readonly<{
  area: string;
  position: number;
}> | null;
type WidgetDestination = Readonly<{ area: string; position?: number }> | null;
type PlacementChange = {
  id: string;
  before: WidgetPlacement;
  after: WidgetDestination;
};
type PreferenceChange = {
  name: SettingsPreference;
  before: string | null;
  after: string | null;
};
export type SettingsStore = Readonly<{
  read: (name: SettingsPreference) => string | null;
  write: (name: SettingsPreference, value: string | null) => void;
  exists: (id: string) => boolean;
  placement: (id: string) => WidgetPlacement;
  place: (id: string, placement: WidgetDestination) => void;
  isExtension: (id: string) => boolean;
  addonsArea: string;
}>;

export class SettingsRollbackError extends Error {
  constructor(cause: unknown) {
    super("FENNEVIA_SETTINGS_ROLLBACK_FAILED", { cause });
    Object.defineProperty(this, "fenneviaPhase", {
      value: "settings-import-rollback",
    });
  }
}

export function captureSettingsPreferences(
  store: SettingsStore,
): SettingsPreferenceSnapshot {
  return Object.freeze(
    Object.fromEntries(
      settingsPreferences.map((name) => [name, store.read(name)]),
    ),
  ) as SettingsPreferenceSnapshot;
}

export function settingsPreferencesMatch(
  store: SettingsStore,
  expected: SettingsPreferenceSnapshot,
): boolean {
  return settingsPreferences.every(
    (name) => store.read(name) === expected[name],
  );
}

function planLayout(
  store: SettingsStore,
  next: ComposableCustomizeLayout | null,
  currentLayout: ComposableCustomizeLayout,
  mode: "edit" | "import",
) {
  const ids = next ? settingsFirefoxIds(next) : [];
  // An ordinary edit can adopt only a newly placed palette item. An import
  // recomputes ownership from this profile's inventory, never from the file.
  const existing =
    mode === "edit"
      ? new Set(settingsFirefoxIds(currentLayout))
      : new Set<string>();
  const adopted = new Set(
    currentLayout.adopted.filter((id) => ids.includes(id)),
  );
  const changes: PlacementChange[] = [];
  const destination = (area: string) =>
    mode === "edit" ? { area } : { area, position: 0 };
  for (const id of currentLayout.adopted) {
    if (!ids.includes(id) && store.exists(id)) {
      const before = store.placement(id);
      if (before?.area !== NAVBAR_AREA) continue;
      changes.push({
        id,
        before,
        after: store.isExtension(id) ? destination(store.addonsArea) : null,
      });
    }
  }
  for (const id of ids) {
    if (existing.has(id) || adopted.has(id) || !store.exists(id)) continue;
    const before = store.placement(id);
    if (before === null || before.area === store.addonsArea) {
      changes.push({ id, before, after: destination(NAVBAR_AREA) });
      adopted.add(id);
    }
  }
  const serialized = next
    ? serializeComposableCustomizeLayout({ ...next, adopted: [...adopted] })
    : null;
  return { changes, serialized };
}

export function applyLayoutTransaction(
  store: SettingsStore,
  next: ComposableCustomizeLayout | null,
  currentLayout: ComposableCustomizeLayout,
): void {
  const { changes, serialized } = planLayout(
    store,
    next,
    currentLayout,
    "edit",
  );
  commit(store, changes, [
    { name: LAYOUT_PREF, before: store.read(LAYOUT_PREF), after: serialized },
  ]);
}

export function applySettingsTransaction(
  store: SettingsStore,
  settings: PortableSettings,
  currentLayout: ComposableCustomizeLayout,
  expected: SettingsPreferenceSnapshot,
): "imported" | "changed" | "failed" {
  if (!settingsPreferencesMatch(store, expected)) return "changed";
  const { changes, serialized } = planLayout(
    store,
    settings.layout,
    currentLayout,
    "import",
  );
  const values: SettingsPreferenceSnapshot = {
    "fennevia.customize.layout": serialized,
    "fennevia.customize.style": serializeCustomizeStyle(settings.style),
    "fennevia.customize.panels": serializeCustomizePanels(settings.panels),
  };
  try {
    commit(
      store,
      changes,
      settingsPreferences.map((name) => ({
        name,
        before: expected[name],
        after: values[name],
      })),
    );
    return "imported";
  } catch (error) {
    if (error instanceof SettingsRollbackError) throw error;
    return "failed";
  }
}

function commit(
  store: SettingsStore,
  changes: readonly PlacementChange[],
  writes: readonly PreferenceChange[],
): void {
  const placed: PlacementChange[] = [];
  const written: PreferenceChange[] = [];
  try {
    for (const change of changes) {
      placed.push(change);
      store.place(change.id, change.after);
      if (store.placement(change.id)?.area !== change.after?.area) {
        throw new Error("FENNEVIA_SETTINGS_PLACEMENT_FAILED");
      }
    }
    for (const change of writes) {
      written.push(change);
      store.write(change.name, change.after);
      if (store.read(change.name) !== change.after) {
        throw new Error("FENNEVIA_SETTINGS_WRITE_FAILED");
      }
    }
  } catch (cause) {
    let rollbackFailed = false;
    for (const change of written.reverse()) {
      try {
        store.write(change.name, change.before);
        if (store.read(change.name) !== change.before) rollbackFailed = true;
      } catch {
        rollbackFailed = true;
      }
    }
    // Remove the attempted placements first, then restore original area order.
    // Re-inserting in reverse mutation order shifts untouched siblings.
    for (const change of placed) {
      try {
        store.place(change.id, null);
      } catch {
        rollbackFailed = true;
      }
    }
    for (const change of placed
      .flatMap(({ id, before }) => (before ? [{ id, before }] : []))
      .sort(
        (a, b) =>
          a.before.area.localeCompare(b.before.area) ||
          a.before.position - b.before.position,
      )) {
      try {
        store.place(change.id, change.before);
      } catch {
        rollbackFailed = true;
      }
    }
    // CustomizableUI can decline a placement without throwing.
    for (const { id, before } of placed) {
      try {
        const actual = store.placement(id);
        if (
          actual?.area !== before?.area ||
          actual?.position !== before?.position
        ) {
          rollbackFailed = true;
        }
      } catch {
        rollbackFailed = true;
      }
    }
    if (rollbackFailed) throw new SettingsRollbackError(cause);
    throw cause;
  }
}
