// SPDX-License-Identifier: MPL-2.0
import { edgeNames, type EdgeName } from "../../app/edge-surfaces.ts";
import {
  isToolbarOptionalPanelEnabled,
  toolbarLayoutContainsProjectWidget,
  type ProjectWidgetId,
  type ToolbarWidgetsSnapshot,
} from "../../app/toolbar-widgets-state.ts";

export function panelEnabledFor(
  snapshot: ToolbarWidgetsSnapshot | undefined,
  edge: EdgeName,
  customizing = false,
): boolean {
  if (edge === "top") return true;
  if (!snapshot) return false;
  return isToolbarOptionalPanelEnabled(
    snapshot.panels[`${edge}PanelEnabled`],
    snapshot.layout[edge].length,
    customizing,
  );
}

export function findEnabledWidgetEdge(
  snapshot: ToolbarWidgetsSnapshot | undefined,
  id: ProjectWidgetId,
): EdgeName | undefined {
  if (!snapshot) return undefined;
  return edgeNames.find(
    (edge) =>
      panelEnabledFor(snapshot, edge) &&
      toolbarLayoutContainsProjectWidget(snapshot.layout[edge], id),
  );
}
