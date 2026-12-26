import { Button } from '@goodboy/ui';
import type { ChangeGroup } from '../../lib/changeGroupsOf';
import type { DiffGroups } from './types';

type Props = {
  readonly group: ChangeGroup;
  readonly onToggleOpen: DiffGroups['onToggleOpen'];
};

export const OpenGroupLine = ({ group, onToggleOpen }: Props) => (
  <div className="flex min-h-7 min-w-0 items-center justify-between gap-default text-meta text-muted-foreground">
    <span className="min-w-0 truncate">{`The same edit in ${group.files.length} files`}</span>
    <Button size="xs" variant="ghost" onClick={() => onToggleOpen({ id: group.id })}>
      Show it once
    </Button>
  </div>
);
