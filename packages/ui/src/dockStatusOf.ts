import type { DockDropZone } from './dockDropZonesOf';
import type { DockDragPosition } from './dockDragStore';

export const DOCK_IDLE_STATUS = 'Drop on a highlighted area, Esc to cancel.';

type Params = {
  readonly zone: DockDropZone | null;
  readonly names: Readonly<Record<string, string>>;
  readonly isSwap: boolean;
  readonly position: DockDragPosition | null;
};

type NameParams = {
  readonly names: Readonly<Record<string, string>>;
  readonly key: string;
};

export const dockNameOf = ({ names, key }: NameParams): string => names[key] ?? key;

const placeLineOf = ({
  zone,
  names,
  isSwap,
}: Pick<Params, 'zone' | 'names' | 'isSwap'>): string => {
  if (zone === null) {
    return DOCK_IDLE_STATUS;
  }
  if (zone.scope === 'foot') {
    const name = zone.paneKey === null ? '' : dockNameOf({ names, key: zone.paneKey });
    if (zone.target.at === 'bottom') {
      return 'Under the whole page';
    }
    return `Swap with ${name}`;
  }
  if (zone.scope === 'stage') {
    return zone.label;
  }
  if (zone.scope === 'dock') {
    if (zone.placement === 'below') {
      return 'Place below the last panel';
    }
    return `${zone.label} of the dock`;
  }
  const name = zone.paneKey === null ? '' : dockNameOf({ names, key: zone.paneKey });
  if (zone.placement === 'merge') {
    return isSwap ? `Swap with ${name}` : `Merge into ${name} as a tab`;
  }
  return zone.placement === 'below' || zone.placement === 'above'
    ? `${zone.label} ${name}`
    : `${zone.label} of ${name}`;
};

export const dockStatusOf = ({ zone, names, isSwap, position }: Params): string => {
  const place = placeLineOf({ zone, names, isSwap });
  return zone === null || position === null
    ? place
    : `${place}, ${position.index} of ${position.total}`;
};
