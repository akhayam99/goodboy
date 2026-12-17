import { brandId } from '@goodboy/types';
import type { PaneRect } from '@goodboy/ui';
import type { TerminalTabId } from '../../../shared/types/terminal';
import { terminalPanelKeyFrom } from '../../../store/slices/drawer/terminalPanels/terminalPanelEntryOf';
import { TERMINAL_PANEL_KEYS, type TerminalPanelKey } from '../../../store/slices/drawer/state';
import type { TerminalShellStrip } from './terminalShellTargetsOf';

export type TerminalShellGeometry = {
  readonly strips: ReadonlyArray<TerminalShellStrip>;
  readonly cells: Readonly<Partial<Record<TerminalPanelKey, PaneRect>>>;
  readonly panes: ReadonlyArray<TerminalShellPane>;
};

export type TerminalShellPane = {
  readonly key: string;
  readonly rect: PaneRect;
};

type RectParams = {
  readonly element: Element;
};

const paneRectOf = ({ element }: RectParams): PaneRect => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { x: left, y: top, width, height };
};

export const terminalShellGeometryOf = (): TerminalShellGeometry => {
  const strips = [...document.querySelectorAll<HTMLElement>('[data-terminal-strip]')].flatMap(
    (strip): ReadonlyArray<TerminalShellStrip> => {
      const panelKey = terminalPanelKeyFrom({
        key: strip.getAttribute('data-terminal-panel') ?? 'terminal',
      });
      const head = strip.closest('[data-dock-panel-head]') ?? strip;
      if (panelKey === null) {
        return [];
      }
      const tabElements = [...strip.querySelectorAll<HTMLElement>('[data-terminal-tab]')];
      const shown = tabElements.find((element) => element.hasAttribute('data-selected'));
      return [
        {
          panelKey,
          name: (shown ?? tabElements[0])?.getAttribute('data-terminal-name') ?? 'shell',
          head: paneRectOf({ element: head }),
          tabs: tabElements.flatMap((element) => {
            const id = element.getAttribute('data-terminal-tab');
            return id === null
              ? []
              : [{ id: brandId<TerminalTabId>({ value: id }), rect: paneRectOf({ element }) }];
          }),
        },
      ];
    },
  );
  const panes = [...document.querySelectorAll<HTMLElement>('[data-dock-pane]')];
  const cells = Object.fromEntries(
    TERMINAL_PANEL_KEYS.flatMap((key) => {
      const element = panes.find((pane) => pane.dataset.dockPane === key);
      return element === undefined ? [] : [[key, paneRectOf({ element })] as const];
    }),
  );
  return {
    strips,
    cells,
    panes: panes.map((element) => ({
      key: element.dataset.dockPane ?? '',
      rect: paneRectOf({ element }),
    })),
  };
};
