import { List } from '@goodboy/ui/icons';
import { ShellRailItem } from '@goodboy/ui';

type Props = {
  readonly isOpen: boolean;
  readonly moreCount: number;
  readonly onToggle: () => void;
};

export const SessionsTrigger = ({ isOpen, moreCount, onToggle }: Props) => (
  <ShellRailItem
    id="sessions"
    icon={List}
    label="Sessions"
    word={moreCount > 0 ? `${moreCount} more` : 'All sessions'}
    tooltip="Sessions"
    shortcut="sessions.toggle"
    hasPopup="dialog"
    isExpanded={isOpen}
    onSelect={onToggle}
  />
);
