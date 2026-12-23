import { Button } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { PromptField } from '../../../../shared/components/PromptField';
import { useAppStore } from '../../../../store';
import { OUTCOME_ACTION } from '../../commentOutcomeCopy';
import { postOutcomeReply } from '../../postOutcomeReply';
import { useResolveItemDraft } from '../../hooks/useResolveItemDraft';
import type { ReviewEntry } from '../ReviewFlow/useReviewEntries';
import { useOutcomeRun } from './useOutcomeRun';

type Props = {
  readonly sessionId: SessionId;
  readonly entry: ReviewEntry;
  readonly reply: string;
};

export const OutcomeReply = ({ sessionId, entry, reply }: Props) => {
  const resolveWithoutReply = useAppStore((s) => s.resolveWithoutReply);
  const draft = useResolveItemDraft({
    sessionId,
    threadId: entry.threadId,
    proposal: reply === '' ? null : reply,
  });
  const { isBusy, error, run } = useOutcomeRun();
  const { item, thread } = entry.row;
  const canPost = draft.reply.trim() !== '';

  const post = (): Promise<void> =>
    postOutcomeReply({
      state: useAppStore.getState(),
      sessionId,
      threadId: entry.threadId,
      itemId: item.id,
      revision: thread.revision,
      reply: draft.reply,
      isOnRemote: entry.remote !== null,
    });

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <PromptField
        kind="document"
        label={OUTCOME_ACTION.reply}
        value={draft.reply}
        minRows={2}
        maxRows={6}
        disabled={isBusy}
        onChange={draft.setReply}
      />
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant="primary"
          isBusy={isBusy}
          disabled={!canPost}
          onClick={() => void run(post)}
        >
          {OUTCOME_ACTION.postReply}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={isBusy}
          onClick={() => void run(() => resolveWithoutReply({ sessionId, itemId: item.id }))}
        >
          {OUTCOME_ACTION.resolveWithoutReply}
        </Button>
      </div>
      {error !== null && (
        <p role="alert" className="text-meta text-danger">
          {error}
        </p>
      )}
    </div>
  );
};
