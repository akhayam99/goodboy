import type { DockDragPosition, DockDragView } from './dockDragStore';
import type { DockDropZone } from './dockDropZonesOf';
import type { DockGhost } from './dockGhostOf';
import type { DockPress } from './dockPressOf';
import { dockStatusOf } from './dockStatusOf';

type GhostParams = {
  readonly zone: DockDropZone | null;
  readonly isSwap: boolean;
};

type Params = GhostParams & {
  readonly press: DockPress;
  readonly x: number;
  readonly y: number;
  readonly position: DockDragPosition | null;
  readonly before: DockDragView | null;
  readonly ghostOf: (params: GhostParams) => DockGhost | null;
};

export const dockDragViewOf = ({
  press,
  x,
  y,
  zone,
  isSwap,
  position,
  before,
  ghostOf,
}: Params): DockDragView => {
  const isSame =
    before !== null &&
    before.zones === press.zones &&
    before.hoverId === (zone?.id ?? null) &&
    before.isSwap === isSwap &&
    before.position?.index === position?.index;
  const status = (): string => {
    if (isSame) {
      return before.status;
    }
    return press.intake?.isOpen === true && zone !== null
      ? `${press.title} is already open here.`
      : dockStatusOf({ zone, names: press.names, isSwap, position });
  };
  return {
    key: press.key,
    title: press.title,
    x,
    y,
    zones: press.zones,
    panes: press.panes,
    hoverId: zone?.id ?? null,
    names: press.names,
    ghost: isSame ? before.ghost : ghostOf({ zone, isSwap }),
    isSwap,
    isKeyboard: press.isKeyboard,
    position,
    status: status(),
  };
};
