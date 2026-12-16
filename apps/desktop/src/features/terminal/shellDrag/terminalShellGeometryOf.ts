import { brandId } from '@goodboy/types';
import type { PaneRect } from '@goodboy/ui';
import type { TerminalTabId } from '../../../shared/types/terminal';
import { terminalPanelKeyFrom } from '../../../store/slices/drawer/terminalPanels/terminalPanelEntryOf';
import type { TerminalShellStrip } from './terminalShellTargetsOf';

export type TerminalShellGeometry = {
  readonly strips: ReadonlyArray<TerminalShellStrip>;
  readonly cell: PaneRect | null;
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
  const cell = document.querySelector('[data-dock-pane="terminal"]');
  return { strips, cell: cell === null ? null : paneRectOf({ element: cell }) };
};
