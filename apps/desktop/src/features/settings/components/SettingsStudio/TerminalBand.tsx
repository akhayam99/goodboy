import { Band } from '@goodboy/ui';
import { TerminalExitStatusRow } from './TerminalExitStatusRow';
import { TerminalPlainRendererRow } from './TerminalPlainRendererRow';

export const TerminalBand = () => (
  <Band inset="content" label="Built-in terminal" headingLevel={2}>
    <div className="flex flex-col">
      <TerminalExitStatusRow />
      <TerminalPlainRendererRow />
    </div>
  </Band>
);
