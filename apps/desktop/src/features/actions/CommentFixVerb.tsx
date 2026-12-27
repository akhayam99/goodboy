import { useMemo } from 'react';
import type { SessionId } from '@goodboy/types';
import { ObjectActionVerb } from './ObjectActionVerb';
import { useActionEnv } from './useActionEnv';
import { useObjectActions } from './useObjectActions';

type Props = {
  readonly sessionId: SessionId;
  readonly threadId: string;
};

const START_RUN = 'reviewComment.startRun';
const FIX = 'reviewComment.draft';

export const CommentFixVerb = ({ sessionId, threadId }: Props) => {
  const target = useMemo(
    () => ({ kind: 'reviewComment' as const, sessionId, threadId }),
    [sessionId, threadId],
  );
  const env = useActionEnv({ origin: 'button' });
  const { actions } = useObjectActions({ target, env });
  const isRunFirst = actions.some(({ id, slot }) => id === START_RUN && slot === 'primary');
  return (
    <span data-thread-verb="fix" className="inline-flex empty:hidden">
      <ObjectActionVerb target={target} actionId={isRunFirst ? START_RUN : FIX} />
    </span>
  );
};
