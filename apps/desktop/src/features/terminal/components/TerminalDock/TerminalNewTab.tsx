import { Plus } from '@goodboy/ui/icons';
import { IconButton } from '@goodboy/ui';
import { openTerminalHere } from '../../openTerminalHere';

export const TerminalNewTab = () => (
  <IconButton
    icon={Plus}
    label="New terminal"
    shortcut="terminal.newTab"
    size="sm"
    variant="ghost"
    tooltipSide="top"
    onClick={openTerminalHere}
  />
);
