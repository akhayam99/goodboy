import { Check } from '@goodboy/ui/icons';
import { ICON_SIZE, SelectableRow, TruncatedText, cn } from '@goodboy/ui';
import type { Workspace } from '@goodboy/types';
import { SWITCHER_ROW } from './switcherRowClass';
import { WorkspaceTile } from './WorkspaceTile';

type Props = {
  readonly workspace: Workspace;
  readonly isActive: boolean;
  readonly onFocus: () => void;
  readonly onSelect: () => void;
};

export const CurrentWorkspaceRow = ({ workspace, isActive, onFocus, onSelect }: Props) => (
  <SelectableRow
    selected={false}
    ariaCurrent="true"
    ariaLabel={`${workspace.name}, the workspace you are in`}
    tabIndex={isActive ? 0 : -1}
    onFocus={onFocus}
    onClick={onSelect}
    dataAttributes={{ 'data-switcher-target': workspace.id, 'data-workspace-current': '' }}
    className={cn(SWITCHER_ROW, isActive && 'bg-hover')}
  >
    <WorkspaceTile workspace={workspace} />
    <TruncatedText className="min-w-0 flex-1 text-foreground">{workspace.name}</TruncatedText>
    <Check size={ICON_SIZE.row} aria-hidden className="shrink-0 text-foreground" />
  </SelectableRow>
);
