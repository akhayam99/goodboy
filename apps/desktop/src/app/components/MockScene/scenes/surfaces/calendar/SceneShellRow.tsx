import type { ReactNode } from 'react';

type Props = {
  readonly isDockOpen: boolean;
  readonly children: ReactNode;
};

const PLACES_RAIL_PX = 64;
const TOOL_RAIL_PX = 56;
const DOCK_PANEL_PX = 400;
const DRAWER_GUTTER_PX = 12;

export const SceneShellRow = ({ isDockOpen, children }: Props) => (
  <>
    <div aria-hidden="true" className="shrink-0 bg-subtle" style={{ width: PLACES_RAIL_PX }} />
    <div className="flex min-h-0 min-w-0 flex-1">{children}</div>
    {isDockOpen ? (
      <div
        aria-hidden="true"
        className="shrink-0 bg-subtle"
        style={{ width: DOCK_PANEL_PX + DRAWER_GUTTER_PX }}
      />
    ) : null}
    <div aria-hidden="true" className="shrink-0 bg-subtle" style={{ width: TOOL_RAIL_PX }} />
  </>
);
