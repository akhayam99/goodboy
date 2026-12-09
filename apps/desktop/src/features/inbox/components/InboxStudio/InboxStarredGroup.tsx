import { Button } from '@goodboy/ui';
import type { InboxRecord } from '../../types';
import type { StarredRow } from '../../useInboxStars';
import { TaskGroupRows } from './TaskGroupRows';

type Props = {
  readonly rows: ReadonlyArray<StarredRow>;
  readonly records: ReadonlyArray<InboxRecord>;
  readonly isExpanded: boolean;
  readonly selectedKey: string | null;
  readonly cursorKey: string | null;
  readonly onExpand: () => void;
  readonly onCollapse: () => void;
  readonly onSelect: (record: InboxRecord) => void;
  readonly onActivate: (record: InboxRecord) => void;
  readonly onUnstar: (record: InboxRecord) => void;
  readonly onUnstarClosed: () => void;
};

const STARRED = () => true;

export const InboxStarredGroup = ({
  rows,
  records,
  isExpanded,
  selectedKey,
  cursorKey,
  onExpand,
  onCollapse,
  onSelect,
  onActivate,
  onUnstar,
  onUnstarClosed,
}: Props) => {
  if (records.length === 0) {
    return null;
  }
  const hasClosed = rows.some((row) => row.issue.state === 'done');
  return (
    <TaskGroupRows
      label="Starred"
      records={records}
      isExpanded={isExpanded}
      canCollapse
      action={
        hasClosed ? (
          <Button variant="ghost" size="xs" onClick={onUnstarClosed}>
            Unstar closed
          </Button>
        ) : undefined
      }
      selectedKey={selectedKey}
      cursorKey={cursorKey}
      onExpand={onExpand}
      onCollapse={onCollapse}
      onSelect={onSelect}
      onActivate={onActivate}
      starOf={STARRED}
      onToggleStar={onUnstar}
    />
  );
};
