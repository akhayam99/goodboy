import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import type { MeetingRecorderSnapshot } from '@goodboy/types';
import { startPoll } from '../../../../../shared/lib/usePoll/startPoll';
import { meetingRecorderCommands } from '../../../../meeting-recorder/meetingRecorderCommands';
import { autoStopAtOf } from '../../autoStopAtOf';
import { useCallChipTranscribeStore } from '../../callChipTranscribeStore';
import { nextCallStartOf } from '../../nextCallStartOf';
import { reportChipError } from '../../reportChipError';
import { runTranscribeAction } from '../../runTranscribeAction';

const CHECK_EVERY_MS = 15_000;

type Params = {
  readonly meetingKey: string | null;
  readonly endAt: number | null;
  readonly title: string;
  readonly lastActive: MutableRefObject<MeetingRecorderSnapshot | null>;
};

export const useAutoStop = ({ meetingKey, endAt, title, lastActive }: Params): number | null => {
  const upcoming = useCallChipTranscribeStore((state) => state.upcoming);
  const latestTitle = useRef(title);
  const isStopping = useRef(false);
  latestTitle.current = title;
  const autoStopAt = useMemo(
    () =>
      endAt === null
        ? null
        : autoStopAtOf({ endAt, nextStart: nextCallStartOf({ calls: upcoming, endAt }) }),
    [endAt, upcoming],
  );

  useEffect(() => {
    if (meetingKey === null || autoStopAt === null || Date.now() >= autoStopAt) {
      return;
    }
    const check = (): void => {
      if (Date.now() < autoStopAt || isStopping.current) {
        return;
      }
      isStopping.current = true;
      meetingRecorderCommands
        .stop({ meetingKey })
        .then(() =>
          runTranscribeAction({
            action: { kind: 'recorder', op: 'stop', meetingKey },
            snapshot: lastActive.current,
            title: latestTitle.current,
            now: Date.now(),
          }),
        )
        .catch((error: unknown) => reportChipError({ title: "Couldn't stop transcribing", error }))
        .finally(() => {
          isStopping.current = false;
        });
    };
    return startPoll({ run: check, everyMs: CHECK_EVERY_MS, gate: 'always', isImmediate: false });
  }, [meetingKey, autoStopAt, lastActive]);

  return meetingKey === null ? null : autoStopAt;
};
