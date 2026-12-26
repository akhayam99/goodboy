import { useState } from 'react';
import { Button } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import type { PendingOpenQuestionDelivery } from '../../../../store/slices/open-questions/state';
import { questionParts } from '../../../context/questionParts';
import type { NeedLook } from '../MoveCard/needLook';
import { NeedsYouTile } from '../MoveCard/NeedsYouTile';

type Props = {
  readonly sessionId: SessionId;
  readonly delivery: PendingOpenQuestionDelivery;
  readonly isPrimary: boolean;
  readonly look?: NeedLook;
};

const SEND_AGAIN = 'Send again';

export const NeedsYouUnsent = ({ sessionId, delivery, isPrimary, look = 'row' }: Props) => {
  const retry = useAppStore((state) => state.retryOpenQuestionDelivery);
  const [isBusy, setIsBusy] = useState(false);
  const { attemptId, pairs, error } = delivery;
  const sendAgain = (): void => {
    setIsBusy(true);
    void retry({ sessionId, attemptId }).finally(() => setIsBusy(false));
  };
  return (
    <NeedsYouTile
      look={look}
      moveId={`unsent:${attemptId}`}
      sentKey={null}
      isPrimary={isPrimary}
      title={pairs.length === 1 ? "Your answer isn't sent yet" : "Your answers aren't sent yet"}
      meta={error}
      below={
        <ul className="flex min-w-0 flex-col gap-default">
          {pairs.map((pair) => (
            <li key={pair.id} dir="auto" className="flex min-w-0 flex-col gap-tight">
              <span className="min-w-0 text-ui wrap-anywhere text-muted-foreground">
                {questionParts({ text: pair.text }).title}
              </span>
              <span className="min-w-0 rounded-md bg-fill px-3 py-2 text-ui wrap-anywhere text-foreground">
                {pair.answer}
              </span>
            </li>
          ))}
        </ul>
      }
      actions={
        <Button
          size="sm"
          variant={isPrimary ? 'primary' : 'secondary'}
          data-need-act=""
          isBusy={isBusy}
          disabled={isBusy}
          onClick={sendAgain}
        >
          {SEND_AGAIN}
        </Button>
      }
    />
  );
};
