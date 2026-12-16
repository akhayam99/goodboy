import { useContext } from 'react';
import { DockCellContext, ScrollFade, SegmentedTabs } from '@goodboy/ui';
import { useElementWidth } from '../../../../shared/hooks/useElementWidth';
import { TerminalHeadWidthContext } from './terminalHeadWidthContext';
import { TerminalShellDropGhost } from '../../shellDrag/TerminalShellDropGhost';
import { terminalPanelKeyFrom } from '../../../../store/slices/drawer/terminalPanels/terminalPanelEntryOf';
import { terminalHeadMinWidthOf } from '../../terminalHeadMinWidthOf';
import { TerminalNewTab } from './TerminalNewTab';
import { terminalTabNode } from './terminalTabNode';

const OPTIONS = [{ value: 'terminal', label: 'Terminals', node: terminalTabNode }] as const;

const keepShown = (): void => undefined;

export const TerminalDockHead = () => {
  const head = useElementWidth();
  const cellKey = useContext(DockCellContext);
  const panelKey = (cellKey === null ? null : terminalPanelKeyFrom({ key: cellKey })) ?? 'terminal';
  const isFirstPanel = panelKey === 'terminal';
  return (
    <div
      ref={head.ref}
      data-terminal-strip=""
      data-terminal-panel={panelKey}
      style={{ minWidth: terminalHeadMinWidthOf({ hasNewTab: isFirstPanel }) }}
      className="flex flex-1 items-center gap-1"
    >
      <TerminalHeadWidthContext.Provider value={head.width}>
        <ScrollFade
          orientation="horizontal"
          className="min-w-0 shrink"
          viewportClassName="flex items-center"
        >
          <SegmentedTabs
            size="xs"
            ariaLabel="Terminals"
            value="terminal"
            options={OPTIONS}
            onChange={keepShown}
          />
        </ScrollFade>
      </TerminalHeadWidthContext.Provider>
      {isFirstPanel ? <TerminalNewTab /> : null}
      <TerminalShellDropGhost panelKey={panelKey} />
    </div>
  );
};
