import { useEffect, useState } from 'react';
import { Button, StatusDot } from '@goodboy/ui';
import { countNoun } from '../../../../shared/utils/countNoun';
import { isWaitingThread } from '../../lib/isWaitingThread';
import { CommentThread } from './CommentThread';
import type { DiffComments, DiffThread } from './types';

type Props = {
  readonly threads: ReadonlyArray<DiffThread>;
  readonly comments: DiffComments;
  readonly place: string;
  readonly shownThreadId: string | null;
  readonly hasPath?: boolean;
};

export const OutdatedThreads = ({
  threads,
  comments,
  place,
  shownThreadId,
  hasPath = false,
}: Props) => {
  const isAsked = threads.some((thread) => thread.id === shownThreadId);
  const [isOpen, setIsOpen] = useState(isAsked);
  useEffect(() => {
    if (isAsked) {
      setIsOpen(true);
    }
  }, [isAsked]);
  const waiting = threads.filter((thread) => isWaitingThread({ thread })).length;
  const count = countNoun({ count: threads.length, one: 'comment' });
  return (
    <div data-outdated-threads="" className="flex min-w-0 flex-col gap-tight">
      <div className="flex min-h-7 min-w-0 items-center gap-tight text-meta text-muted-foreground">
        {waiting === 0 ? null : <StatusDot size="sm" tone="warning" />}
        <span>
          {waiting === 0 ? `${count} ${place}` : `${count} ${place}, ${waiting} waiting for you`}
        </span>
        <Button
          size="xs"
          variant="ghost"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((isShown) => !isShown)}
        >
          {isOpen ? 'Hide' : 'Show'}
        </Button>
      </div>
      {isOpen ? (
        <ul className="flex min-w-0 flex-col gap-tight">
          {threads.map((thread) => (
            <li key={thread.id} className="flex min-w-0 list-none flex-col gap-1">
              {hasPath ? (
                <span className="min-w-0 truncate text-meta text-muted-foreground">
                  {thread.filePath}
                </span>
              ) : null}
              <CommentThread thread={thread} comments={comments} />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
};
