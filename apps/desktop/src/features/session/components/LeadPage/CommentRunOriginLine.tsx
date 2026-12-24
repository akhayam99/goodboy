import { useMemo } from 'react';
import { Check, MessageSquare } from '@goodboy/ui/icons';
import { Button, cn } from '@goodboy/ui';
import type { Agent, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { selectOpenDrawer } from '../../../../store/slices/drawer/selectOpenDrawer';
import { openReviewCommentHere } from '../../../resolve/openReviewCommentHere';
import type { CommentRunHead } from '../../../resolve/commentRunHeadsOf';
import { commentRunOriginLineOf } from '../../commentRunOriginLineOf';

type Props = {
  readonly sessionId: SessionId;
  readonly agent: Agent;
  readonly heads: ReadonlyArray<CommentRunHead>;
};

export const CommentRunOriginLine = ({ sessionId, agent, heads }: Props) => {
  const openDrawer = useAppStore((state) => state.openDrawer);
  const line = useMemo(() => commentRunOriginLineOf({ heads }), [heads]);
  const openThreadId = useAppStore((state) => {
    const open = selectOpenDrawer(state);
    return open?.kind === 'conversation' && open.sessionId === sessionId
      ? open.payload.threadId
      : null;
  });
  if (line === null) {
    return null;
  }
  const isOpen = openThreadId !== null && heads.some((head) => head.threadId === openThreadId);
  return (
    <Button
      variant="quiet"
      size="xs"
      data-comment-run-origin={agent.id}
      aria-label={line.label}
      aria-expanded={isOpen}
      title={line.title}
      className={cn(
        'min-w-0 max-w-full self-start font-normal',
        isOpen && 'bg-hover text-foreground',
      )}
      onClick={() => openReviewCommentHere({ openDrawer, sessionId, threadId: line.threadId })}
    >
      <MessageSquare aria-hidden className="size-3 shrink-0" />
      <span className="shrink-0 text-foreground">{line.who}</span>
      {line.place === null ? null : (
        <span className="min-w-0 truncate text-code text-faint-foreground">{line.place}</span>
      )}
      <span aria-hidden className="text-faint-foreground">
        ·
      </span>
      <span
        data-origin-state={line.isResolved ? 'resolved' : 'open'}
        className={cn('flex shrink-0 items-center gap-1', line.isResolved && 'text-success')}
      >
        {line.isResolved ? <Check aria-hidden className="size-3" /> : null}
        {line.state}
      </span>
    </Button>
  );
};
