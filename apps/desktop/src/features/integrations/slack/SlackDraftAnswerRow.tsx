import type { IntegrationDraft } from '@goodboy/types';
import { Button } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { actionButtonLookOf } from '../../actions/actionButtonLookOf';
import { useSlackDraftAnswer } from './hooks/useSlackDraftAnswer';
import { isSlackDraftUnsure } from './isSlackDraftUnsure';
import { SlackKeyNotice } from './SlackKeyNotice';
import { slackKeyFixOf } from './slackKeyFixOf';
import { slackNoRightOf } from './slackNoRightOf';

type Props = {
  readonly draft: IntegrationDraft;
  readonly body: string;
  readonly isLimitShown?: boolean;
  readonly onEdit?: (() => void) | null;
};

export const SlackDraftAnswerRow = ({
  draft,
  body,
  isLimitShown = false,
  onEdit = null,
}: Props) => {
  const answer = useSlackDraftAnswer({ draft });
  const { press, isTaken, refusal } = answer;
  const isUnsure = isSlackDraftUnsure({ draft });
  const isReaction = draft.verb === 'reaction-add';
  const isBusy = press !== null;
  const isLimited = useAppStore((state) => {
    const rights = state.teamFeeds[draft.workspaceId]?.reach.rights ?? null;
    return (isReaction ? rights?.canReact : rights?.canReply) === false;
  });
  const isKnownNo = isLimited && !isUnsure;
  const limit =
    isKnownNo && !isLimitShown ? slackNoRightOf({ act: isReaction ? 'react' : 'reply' }) : null;
  const isKeyNoted = slackKeyFixOf({ refusal }) !== null;
  const note = answer.note ?? (isKeyNoted ? null : (refusal?.text ?? null));
  const canSendAgain = refusal === null ? !isKnownNo : refusal.canSendAgain;
  const isLookFirst = isUnsure || (refusal?.fix === 'open-in-slack' && !canSendAgain);
  const canOpen = isUnsure || refusal?.fix === 'open-in-slack';

  return (
    <div className="flex min-w-0 flex-col gap-tight">
      <SlackKeyNotice
        workspaceId={draft.workspaceId}
        refusal={isTaken ? null : (refusal ?? limit)}
        hasTried={refusal !== null}
        onDone={answer.forgetRefusal}
      />
      {note === null ? null : (
        <p role="status" className="text-meta text-muted-foreground">
          {note}
        </p>
      )}
      {isTaken ? null : (
        <div className="flex flex-wrap items-center gap-tight">
          {canOpen ? (
            <Button
              variant={isLookFirst ? 'primary' : 'secondary'}
              size="sm"
              isBusy={press === 'open'}
              busyLabel="Opening…"
              disabled={isBusy}
              onClick={() => void answer.openInSlack()}
            >
              Open in Slack
            </Button>
          ) : null}
          <Button
            variant={isLookFirst || !canSendAgain ? 'secondary' : 'primary'}
            size="sm"
            isBusy={press === 'send'}
            busyLabel="Sending…"
            disabled={isBusy}
            onClick={() => void answer.send({ body })}
          >
            {isUnsure ? 'Send again' : 'Send'}
          </Button>
          {isUnsure || isReaction || onEdit === null ? null : (
            <Button variant="secondary" size="sm" disabled={isBusy} onClick={onEdit}>
              Edit
            </Button>
          )}
          <Button
            {...actionButtonLookOf({ verb: 'discard', variant: 'ghost' })}
            size="sm"
            disabled={isBusy}
            onClick={() => void answer.discard()}
          >
            Discard
          </Button>
        </div>
      )}
    </div>
  );
};
