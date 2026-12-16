import type { DockDropZone } from './dockDropZonesOf';

type Params = {
  readonly zones: ReadonlyArray<DockDropZone>;
  readonly keepId: string | null;
};

export const dockDistinctZonesOf = ({ zones, keepId }: Params): ReadonlyArray<DockDropZone> => {
  const seen = new Set<string>();
  return zones.filter((zone) => {
    const shape = JSON.stringify(zone.layout);
    if (zone.id !== keepId && seen.has(shape)) {
      return false;
    }
    seen.add(shape);
    return true;
  });
};
