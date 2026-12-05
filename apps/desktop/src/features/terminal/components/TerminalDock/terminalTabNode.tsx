import type { SegmentNodeParams } from '@goodboy/ui';
import { TerminalHeadTabs } from './TerminalHeadTabs';

export const terminalTabNode = ({ isActive, handleKey, select }: SegmentNodeParams) => (
  <TerminalHeadTabs isShown={isActive} handleKey={handleKey} onShow={select} />
);
