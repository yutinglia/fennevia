// SPDX-License-Identifier: MPL-2.0
import type { ToolbarWidgetsEditOperation } from "../../app/toolbar-widgets-state.ts";
import {
  createComposableCustomizeLayout,
  findComposableLayoutTarget,
  insertComposableLayoutContainer,
  insertComposableLayoutTarget,
  insertComposableLayoutWrapper,
  isComposableSingletonTarget,
  moveComposableLayoutNode,
  removeComposableLayoutNode,
  setComposableLayoutContainerDirection,
  setComposableLayoutContainerPadding,
  setComposableLayoutItemStyle,
  setComposableMultiplePlacements,
  type ComposableCustomizeLayout,
  type ComposableLayoutTarget,
  type ComposableLayoutWrapperKind,
} from "../customize-layout.ts";

export type PaletteTarget =
  | ComposableLayoutTarget
  | Readonly<{ direction: "column" | "row"; source: "container" }>
  | Readonly<{ kind: ComposableLayoutWrapperKind; source: "wrapper" }>;

// Compute the entire candidate before any native placement or preference write.
// A null candidate explicitly clears the user layout.
export function editLayout(
  base: ComposableCustomizeLayout,
  edit: Extract<ToolbarWidgetsEditOperation, { revision: number }>,
  palette: ReadonlyMap<string, PaletteTarget>,
): ComposableCustomizeLayout | null {
  switch (edit.type) {
    case "add-node": {
      const target = palette.get(edit.token);
      if (!target)
        throw new Error("FENNEVIA_COMPOSABLE_LAYOUT_PALETTE_INVALID");
      if (target.source === "container") {
        return insertComposableLayoutContainer(base, target.direction, edit);
      }
      if (target.source === "wrapper") {
        return insertComposableLayoutWrapper(base, target.kind, edit);
      }
      if (
        target.source !== "special" &&
        (!base.allowMultiplePlacements || isComposableSingletonTarget(target))
      ) {
        const existing = findComposableLayoutTarget(base, target);
        if (existing) return moveComposableLayoutNode(base, existing, edit);
      }
      return insertComposableLayoutTarget(base, target, edit);
    }
    case "move-node":
      return moveComposableLayoutNode(base, edit.from, edit.to);
    case "remove-node":
      return removeComposableLayoutNode(base, edit.location);
    case "set-multiple-placements":
      return setComposableMultiplePlacements(base, edit.allow);
    case "set-container-direction":
      return setComposableLayoutContainerDirection(
        base,
        edit.location,
        edit.direction,
      );
    case "set-container-padding":
      return setComposableLayoutContainerPadding(
        base,
        edit.location,
        edit.padding,
      );
    case "set-node-style":
      return setComposableLayoutItemStyle(base, edit.location, edit.style);
    case "clean-layout":
      return createComposableCustomizeLayout(
        {
          top: [
            {
              target: { id: "customize-shell", source: "project" },
              type: "item",
            },
          ],
        },
        { allowMultiplePlacements: base.allowMultiplePlacements },
      );
    case "reset-layout":
      return null;
  }
}
