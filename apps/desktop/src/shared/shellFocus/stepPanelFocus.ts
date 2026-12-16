import { useAppStore } from '../../store';
import { panelFocusKeyOf } from '../../store/slices/drawer/panelFocusKeyOf';
import { panelFocusRingOf } from '../../store/slices/drawer/panelFocusRingOf';
import { EMPTY_DRAWER_GRID } from '../../store/slices/drawer/state';
import { shellPanelsOf } from '../../store/slices/drawer/shellPanelsOf';
import { focusPanelElement } from './focusPanelElement';
import { focusShellPanel } from './focusShellPanel';

type Params = {
  readonly step: 1 | -1;
};

type RingParams = {
  readonly ring: ReadonlyArray<string>;
  readonly fallback: string;
};

const focusedKeyOf = ({ ring, fallback }: RingParams): string => {
  const key = document.activeElement?.closest<HTMLElement>('[data-dock-focus]')?.dataset.dockFocus;
  return key !== undefined && ring.includes(key) ? key : fallback;
};

export const stepPanelFocus = ({ step }: Params): void => {
  const state = useAppStore.getState();
  const panels = shellPanelsOf({ state });
  const ring = panelFocusRingOf({ panels, grid: state.drawerGrid ?? EMPTY_DRAWER_GRID });
  const from = ring.indexOf(focusedKeyOf({ ring, fallback: panelFocusKeyOf({ panels }) }));
  const next = ring[(Math.max(0, from) + step + ring.length) % ring.length];
  if (next === undefined) {
    return;
  }
  focusShellPanel({ key: next });
  focusPanelElement({ key: next });
};
