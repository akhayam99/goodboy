import { Band } from '@goodboy/ui';
import { TerminalPlainRendererRow } from './TerminalPlainRendererRow';

export const TerminalBand = () => (
  <Band inset="content" label="Terminal in Goodboy" headingLevel={2}>
    <div className="flex flex-col">
      <TerminalPlainRendererRow />
    </div>
  </Band>
);
