import { Button } from '@goodboy/ui';
import { usePendingAction } from '../../shared/hooks/usePendingAction';
import { actionButtonLookOf } from '../actions/actionButtonLookOf';
import { joinMeeting } from '../calendar/joinMeeting';
import type { NextMeeting } from './reads/nextMeetingsOf';

type Props = {
  readonly meeting: NextMeeting;
  readonly now: number;
};

const JOIN_BEFORE_MS = 20 * 60_000;

const JOIN = actionButtonLookOf({ verb: 'Join call', variant: 'secondary' });

export const JoinCall = ({ meeting, now }: Props) => {
  const { pendingKeys, run } = usePendingAction();
  const { call } = meeting;
  const link = call?.link ?? null;
  if (call === null || link === null || meeting.startAt - now > JOIN_BEFORE_MS) {
    return null;
  }
  const key = `join-call:${meeting.id}`;
  return (
    <Button
      size="sm"
      variant={JOIN.variant}
      intent={JOIN.intent}
      aria-label={`Join call for ${meeting.title}`}
      isBusy={pendingKeys.has(key)}
      onClick={() =>
        void run({
          key,
          failureTitle: "Couldn't open the call link",
          task: () => joinMeeting({ link, call }),
        })
      }
    >
      Join call
    </Button>
  );
};
