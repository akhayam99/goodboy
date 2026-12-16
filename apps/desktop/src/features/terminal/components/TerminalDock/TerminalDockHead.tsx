import { useContext } from 'react';
import { DockCellContext, ScrollFade, SegmentedTabs } from '@goodboy/ui';
import { useElementWidth } from '../../../../shared/hooks/useElementWidth';
import { TerminalHeadWidthContext } from './terminalHeadWidthContext';
import { TerminalNewTab } from './TerminalNewTab';
import { terminalTabNode } from './terminalTabNode';

const OPTIONS = [{ value: 'terminal', label: 'Terminals', node: terminalTabNode }] as const;

const keepShown = (): void => undefined;

export const TerminalDockHead = () => {
  const head = useElementWidth();
  const cellKey = useContext(DockCellContext);
  const isFirstPanel = cellKey === null || cellKey === 'terminal';
  return (
    <div ref={head.ref} data-terminal-strip="" className="flex min-w-0 flex-1 items-center gap-1">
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
    </div>
  );
};
