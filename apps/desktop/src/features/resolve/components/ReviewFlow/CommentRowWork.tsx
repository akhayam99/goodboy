import { useState } from 'react';
import { Button } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { ItemWorkLine } from '../../../live-state/itemWork/ItemWorkLine';
import { ITEM_WORK_WORDS } from '../../../live-state/itemWork/itemWorkWords';
import type { CommentRowResult } from '../../commentRowResultOf';
import type { CommentWork } from '../../commentWorkOf';
import type { CommentTarget } from '../CommentResult/CommentResultChange';
import { ThreadCommentResult } from '../CommentResult/ThreadCommentResult';
import { RowFixDiffLink } from './RowFixDiffLink';
import { CommentWorkLine, type StopWorkParams } from './CommentWorkLine';
import type { ReviewEntry } from './useReviewEntries';

type Props = {
  readonly sessionId: SessionId;
  readonly entry: ReviewEntry;
  readonly work: CommentWork | null;
  readonly result: CommentRowResult | null;
  readonly isStarting: boolean;
  readonly onStopWork: (params: StopWorkParams) => void;
  readonly onGoToComment: (target: CommentTarget) => void;
};

const STARTING_DETAIL = 'Starting the fix';

export const CommentRowWork = ({
  sessionId,
  entry,
  work,
  result,
  isStarting,
  onStopWork,
  onGoToComment,
}: Props) => {
  const [isOpenChoice, setIsOpenChoice] = useState<boolean | null>(null);
  if (work !== null) {
    return <CommentWorkLine sessionId={sessionId} work={work} onStop={onStopWork} />;
  }
  if (result === null) {
    return isStarting ? <ItemWorkLine state="starting" detail={STARTING_DETAIL} /> : null;
  }
  const isFailed = result.kind === 'failed';
  const isOpen = isFailed || (!isStarting && isOpenChoice === true);
  const action =
    result.kind === 'applied' ? (
      entry.fix?.kind === 'fixed' ? (
        <RowFixDiffLink sessionId={sessionId} entry={entry} commit={entry.fix.commit} />
      ) : null
    ) : isFailed || isStarting ? null : (
      <Button
        variant="ghost"
        size="sm"
        aria-expanded={isOpen}
        onClick={() => setIsOpenChoice(!isOpen)}
      >
        {ITEM_WORK_WORDS.verb.review}
      </Button>
    );
  return (
    <div className="flex min-w-0 flex-col gap-tight">
      <ItemWorkLine
        state={isStarting ? 'starting' : result.state}
        detail={isStarting ? STARTING_DETAIL : isOpen ? null : result.detail}
        action={action}
      />
      {isOpen && result.kind !== 'applied' ? (
        <div data-row-review="" className="flex min-w-0 flex-col rounded-lg bg-subtle p-default">
          <ThreadCommentResult
            sessionId={sessionId}
            threadId={entry.threadId}
            onGoToComment={onGoToComment}
          />
        </div>
      ) : null}
    </div>
  );
};
