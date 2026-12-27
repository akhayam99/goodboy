import { useCallback } from 'react';
import { usePendingAction } from '../../../../shared/hooks/usePendingAction';
import { joinMeeting } from '../../../calendar/joinMeeting';
import type { NextMeeting } from '../../reads/nextMeetingsOf';

type JoinParams = {
  readonly meeting: NextMeeting;
};

type Params = Record<never, never>;

type JoinMeeting = Readonly<{
  join: (params: JoinParams) => void;
  isJoining: (params: JoinParams) => boolean;
}>;

export const useJoinMeeting = ({}: Params): JoinMeeting => {
  const { pendingKeys, run } = usePendingAction();
  const join = useCallback(
    ({ meeting }: JoinParams): void => {
      const { call } = meeting;
      const link = call?.link ?? null;
      if (call === null || link === null) {
        return;
      }
      void run({
        key: `join-call:${meeting.id}`,
        failureTitle: "Couldn't open the call link",
        task: () => joinMeeting({ link, call }),
      });
    },
    [run],
  );
  return { join, isJoining: ({ meeting }) => pendingKeys.has(`join-call:${meeting.id}`) };
};
