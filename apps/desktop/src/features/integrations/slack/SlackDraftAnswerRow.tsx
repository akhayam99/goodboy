import type { IntegrationDraft } from '@goodboy/types';
import { Button } from '@goodboy/ui';
import { actionButtonLookOf } from '../../actions/actionButtonLookOf';
import { AccessNotice } from '../../connect/AccessNotice';
import { useSlackDraftAnswer } from './hooks/useSlackDraftAnswer';
import { isSlackDraftUnsure } from './isSlackDraftUnsure';

type Props = {
  readonly draft: IntegrationDraft;
  readonly body: string;
  readonly onEdit?: (() => void) | null;
};

export const SlackDraftAnswerRow = ({ draft, body, onEdit = null }: Props) => {
  const answer = useSlackDraftAnswer({ draft });
  const { press, isTaken, isRightMissing, note } = answer;
  const isUnsure = isSlackDraftUnsure({ draft });
  const isReaction = draft.verb === 'reaction-add';
  const isBusy = press !== null;

  return (
    <div className="flex min-w-0 flex-col gap-tight">
      {isRightMissing ? (
        <AccessNotice
          workspaceId={draft.workspaceId}
          tool="slack"
          need="write"
          title={`Slack asks for one more right: ${isReaction ? 'reactions:write' : 'chat:write'}`}
          body="This token can only read, so nothing was sent."
          openLabel={isReaction ? 'Let it react' : 'Let it reply'}
          onDone={answer.closeRight}
        />
      ) : null}
      {note === null ? null : (
        <p role="status" className="text-meta text-muted-foreground">
          {note}
        </p>
      )}
      {isTaken ? null : (
        <div className="flex flex-wrap items-center gap-tight">
          {isUnsure ? (
            <Button
              variant="primary"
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
            variant={isUnsure ? 'secondary' : 'primary'}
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
