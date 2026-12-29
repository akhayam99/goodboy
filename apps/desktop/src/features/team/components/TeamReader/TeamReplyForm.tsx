import type { TeamThreadKey, WorkspaceId } from '@goodboy/types';
import { Button, FieldError, Textarea, useEscapeLayer } from '@goodboy/ui';
import { useId } from 'react';
import { eventMatches } from '../../../../shared/keyboard/dispatcher';
import { SHORTCUTS } from '../../../../shared/keyboard/registry';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import { usePressed } from '../../../../shared/hooks/usePressed';
import { useAppStore } from '../../../../store';
import { teamThreadKeyOf } from '../../../../store/slices/team/teamThreadKeyOf';
import { useOpenInSlack } from '../../hooks/useOpenInSlack';
import type { TeamSpot } from '../../view/teamSpotOf';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly thread: TeamThreadKey;
  readonly spot: TeamSpot;
  readonly onClose: () => void;
  readonly onSent: () => void;
};

export const TeamReplyForm = ({ workspaceId, thread, spot, onClose, onSent }: Props) => {
  const { channelId, threadTs } = thread;
  const key = teamThreadKeyOf({ workspaceId, channelId, threadTs });
  const reply = useAppStore((state) => state.teamReplies[key] ?? null);
  const writeTeamReply = useAppStore((state) => state.writeTeamReply);
  const sendTeamReply = useAppStore((state) => state.sendTeamReply);
  const openInSlack = useOpenInSlack({ workspaceId, thread });
  const { pressedKey, press } = usePressed();
  const errorId = useId();
  useEscapeLayer(onClose);
  const text = reply?.text ?? '';
  const isSending = reply?.step === 'sending';
  const hasFailed = reply?.step === 'refused' || reply?.step === 'unsure';
  const place = spot.label;
  const label = spot.isTalk ? `Reply to ${place}` : `Reply in ${place}`;

  const send = async (): Promise<void> => {
    if (text.trim() === '') {
      return;
    }
    if (await sendTeamReply({ workspaceId, channelId, threadTs })) {
      onSent();
    }
  };
  const discard = (): void => {
    writeTeamReply({ workspaceId, channelId, threadTs, text: null });
    onClose();
  };

  return (
    <>
      <Textarea
        autoFocus
        autoGrow
        minRows={3}
        maxRows={10}
        aria-label={label}
        aria-describedby={reply?.reason == null ? undefined : errorId}
        placeholder={label}
        value={text}
        readOnly={isSending}
        onChange={(event) =>
          writeTeamReply({ workspaceId, channelId, threadTs, text: event.target.value })
        }
        onKeyDown={(event) => {
          if (eventMatches({ event: event.nativeEvent, entry: SHORTCUTS['composer.submit'] })) {
            event.preventDefault();
            void press({ key: 'send', task: send });
          }
        }}
      />
      <FieldError id={errorId} error={reply?.reason ?? null} />
      <div className="flex min-w-0 flex-wrap items-center justify-end gap-tight">
        <Button
          variant="ghost"
          size="sm"
          intent={actionIntentOf({ verb: 'discard' })}
          disabled={isSending}
          onClick={discard}
        >
          Discard
        </Button>
        {reply?.step === 'unsure' ? (
          <Button
            variant="secondary"
            size="sm"
            isBusy={pressedKey === 'open'}
            onClick={() => void press({ key: 'open', task: openInSlack })}
          >
            Open in Slack
          </Button>
        ) : null}
        <Button
          size="sm"
          className="min-w-0"
          isBusy={isSending}
          busyLabel="Sending"
          disabled={text.trim() === ''}
          onClick={() => void press({ key: 'send', task: send })}
        >
          <span className="min-w-0 truncate">{hasFailed ? 'Send again' : `Send to ${place}`}</span>
        </Button>
      </div>
    </>
  );
};
