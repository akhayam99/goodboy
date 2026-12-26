import { useState } from 'react';
import type { IntegrationDraft, SessionId } from '@goodboy/types';
import { Button, cn, ICON_SIZE, Textarea, tintClasses } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { CHECK_STATE, NOTHING_CHANGED } from '../../../../store/slices/notifications/errorRecovery';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { AccessNotice } from '../../../connect/AccessNotice';
import { isMissingSlackRight } from '../../../connect/isMissingSlackRight';
import { slackUserNames } from '../../../integrations/slack/nameMaps';
import { slackThreadFirstLine } from '../../../integrations/slack/threadFormulas';
import { useSlackThread } from '../../../integrations/slack/useSlackThread';
import { useSlackThreadActions } from '../../../integrations/slack/useSlackThreadActions';
import { actionButtonLookOf } from '../../../actions/actionButtonLookOf';
import { TranscriptShell } from '../TranscriptShell';

type Props = {
  readonly draft: IntegrationDraft;
  readonly sessionId: SessionId;
};

export const SlackDraftCard = ({ draft, sessionId }: Props) => {
  const channelId = draft.target.channelId ?? '';
  const threadTs = draft.target.threadTs ?? '';
  const workspaceId = draft.workspaceId;
  const isEnabled = channelId !== '' && threadTs !== '';
  const thread = useSlackThread({ workspaceId, channelId, threadTs, isEnabled });
  const threadActions = useSlackThreadActions({ workspaceId, channelId, threadTs, isEnabled });
  const decideSessionSlackDraft = useAppStore((s) => s.decideSessionSlackDraft);
  const reportError = useAppStore((s) => s.reportError);
  const [body, setBody] = useState(draft.body);
  const [isEditing, setIsEditing] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [postedBody, setPostedBody] = useState<string | null>(null);
  const [isRightMissing, setIsRightMissing] = useState(false);
  const isPosted = postedBody !== null;
  const tint = tintClasses('info');

  const rootMessage = thread.messages[0] ?? null;
  const rootAuthorName =
    rootMessage?.userId == null
      ? null
      : (slackUserNames({ users: thread.users }).get(rootMessage.userId) ?? rootMessage.userId);
  const quote =
    rootMessage == null
      ? null
      : `${rootAuthorName == null ? '' : `${rootAuthorName}: `}${slackThreadFirstLine({ text: rootMessage.text })}`;

  const handleSend = async (): Promise<void> => {
    if (threadActions.reply == null) {
      return;
    }
    setIsSending(true);
    let sentBody = postedBody;
    try {
      if (sentBody === null) {
        await threadActions.reply(body);
        sentBody = body;
        setPostedBody(body);
      }
      await decideSessionSlackDraft({
        sessionId,
        draftId: draft.id,
        status: 'sent',
        body: sentBody,
      });
    } catch (failure) {
      if (sentBody === null && isMissingSlackRight({ error: failure })) {
        setIsRightMissing(true);
        return;
      }
      void reportError({
        recovery: CHECK_STATE,
        title:
          sentBody === null
            ? "Couldn't send the Slack reply"
            : "Couldn't mark the Slack reply as sent",
        error: failure,
        sessionId,
        ...(sentBody === null
          ? {}
          : { stays: 'The reply is in Slack. Only its card is still open.' }),
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleDiscard = (): void => {
    decideSessionSlackDraft({ sessionId, draftId: draft.id, status: 'discarded' }).catch(
      (error: unknown) =>
        reportError({
          recovery: NOTHING_CHANGED,
          title: "Couldn't discard the Slack reply",
          error,
          sessionId,
        }),
    );
  };

  return (
    <TranscriptShell
      tone="info"
      variant="boxed"
      data-testid="slack-draft-card"
      className="flex flex-col gap-2 text-meta"
    >
      <div className="flex items-center gap-2">
        <span className={cn('flex shrink-0 items-center', tint.icon)} aria-hidden>
          <CONCEPT_ICONS.slack size={ICON_SIZE.row} />
        </span>
        <span className="text-ui text-foreground">Reply ready for #{thread.channelName}</span>
        <span className="text-meta text-muted-foreground">Needs you</span>
      </div>
      {quote == null ? null : (
        <p className="border-l-2 border-border-soft pl-3 text-meta text-muted-foreground">
          {quote}
        </p>
      )}
      {isEditing && !isPosted ? (
        <Textarea
          autoGrow
          value={body}
          onChange={(event) => setBody(event.target.value)}
          aria-label="Edit reply"
        />
      ) : (
        <p className="text-meta text-foreground">{body}</p>
      )}
      {isRightMissing ? (
        <AccessNotice
          workspaceId={workspaceId}
          tool="slack"
          need="write"
          title="Slack asks for one more right: chat:write"
          body="This token can only read, so nothing was sent."
          openLabel="Let it reply"
          onDone={() => setIsRightMissing(false)}
        />
      ) : null}
      <div className="flex items-center gap-2">
        <Button
          variant="primary"
          size="sm"
          isBusy={isSending}
          busyLabel="Sending…"
          onClick={() => void handleSend()}
        >
          {isPosted ? 'Mark as sent' : 'Send'}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={isSending || isPosted}
          onClick={() => setIsEditing((value) => !value)}
        >
          Edit
        </Button>
        <Button
          {...actionButtonLookOf({ verb: 'discard', variant: 'ghost' })}
          size="sm"
          disabled={isSending || isPosted}
          onClick={handleDiscard}
        >
          Discard
        </Button>
      </div>
    </TranscriptShell>
  );
};
