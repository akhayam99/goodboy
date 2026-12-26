import type { ReactNode } from 'react';
import { StatusDot } from '@goodboy/ui';
import { REVIEW_SOURCE_LABEL } from '@goodboy/core/review-source';
import { Person } from '../../../../shared/components/Person';
import { useNow } from '../../../../shared/hooks/useNow';
import { formatAge } from '../../../../shared/utils/time/formatAge';
import { isBot } from '../../../integrations/github/comment-threads';
import type { DiffThread } from './types';

type Props = {
  readonly thread: DiffThread;
  readonly menu: ReactNode;
};

const AGE_TICK_MS = 30_000;

export const ThreadHead = ({ thread, menu }: Props) => {
  const now = useNow(AGE_TICK_MS);
  const isHost = thread.source === 'host';
  const age = formatAge({ from: thread.createdAt, now });
  const place = isHost && thread.host !== null ? ` on ${REVIEW_SOURCE_LABEL[thread.host]}` : '';
  const isWaiting = !thread.isResolved && (thread.waiting ?? null) !== null;
  const word = thread.statusLabel;
  return (
    <div className="flex min-h-6 min-w-0 items-center justify-between gap-default text-meta text-muted-foreground">
      <span className="flex min-w-0 items-center gap-tight">
        <Person
          login={thread.author}
          avatarUrl={thread.authorAvatarUrl ?? null}
          isBot={isHost ? isBot(thread.author) : thread.isAgent}
        />
        <span className="min-w-0 truncate">{`${age}${place}`}</span>
      </span>
      <span className="flex shrink-0 items-center gap-tight">
        {word === '' ? null : (
          <span data-thread-word="" className="flex items-center gap-1">
            {isWaiting ? <StatusDot size="sm" tone={thread.tone} /> : null}
            {word}
          </span>
        )}
        {menu}
      </span>
    </div>
  );
};
