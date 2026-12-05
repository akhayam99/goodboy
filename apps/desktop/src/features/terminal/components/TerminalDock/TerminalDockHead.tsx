import { SegmentedTabs } from '@goodboy/ui';
import { TerminalNewTab } from './TerminalNewTab';
import { terminalTabNode } from './terminalTabNode';

const OPTIONS = [{ value: 'terminal', label: 'Terminals', node: terminalTabNode }] as const;

const keepShown = (): void => undefined;

export const TerminalDockHead = () => (
  <div className="flex min-w-0 items-center gap-1">
    <SegmentedTabs
      size="xs"
      ariaLabel="Terminals"
      value="terminal"
      options={OPTIONS}
      onChange={keepShown}
    />
    <TerminalNewTab />
  </div>
);
