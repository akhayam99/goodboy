import { useContext, type PointerEvent } from 'react';
import { DockDragContext } from '../dockDragContext';

const CONTROL =
  'button, a, input, select, textarea, [role="button"], [role="combobox"], [data-dock-control]';

type PressParams = {
  readonly event: PointerEvent<HTMLElement>;
};

type DockGrip = {
  readonly canDrag: boolean;
  readonly canLift: boolean;
  readonly press: (params: PressParams) => void;
};

export const useDockGrip = (): DockGrip => {
  const source = useContext(DockDragContext);
  return {
    canDrag: source !== null && source.isKeyboardOnly !== true,
    canLift: source !== null,
    press: ({ event }) => {
      const { target } = event;
      if (source === null || source.isKeyboardOnly === true || !(target instanceof Element)) {
        return;
      }
      if (!event.currentTarget.contains(target) || target.closest(CONTROL) !== null) {
        return;
      }
      source.onStart({ event });
    },
  };
};
