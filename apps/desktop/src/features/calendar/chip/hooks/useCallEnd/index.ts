import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import type { MeetingRecorderSnapshot } from '@goodboy/types';
import { startPoll } from '../../../../../shared/lib/usePoll/startPoll';
import { meetingRecorderCommands } from '../../../../meeting-recorder/meetingRecorderCommands';
import { callEndOf, type CallEnd } from '../../callEndOf';
import { CALL_END_LIMITS } from '../../callEndLimits';
import { useCallChipTranscribeStore } from '../../callChipTranscribeStore';
import { useCallPresenceStore } from '../../callPresenceStore';
import { isCallHeldOf } from '../../isCallHeldOf';
import { lineClockOf, type LineClock } from '../../lineClockOf';
import { nextCallStartOf } from '../../nextCallStartOf';
import { reportChipError } from '../../reportChipError';
import { runTranscribeAction } from '../../runTranscribeAction';

const CHECK_EVERY_MS = 15_000;

type Params = {
  readonly meetingKey: string | null;
  readonly endAt: number | null;
  readonly isAdHoc: boolean;
  readonly title: string;
  readonly segmentCount: number;
  readonly isCounting: boolean;
  readonly lastActive: MutableRefObject<MeetingRecorderSnapshot | null>;
};

type Counting = Pick<Params, 'segmentCount' | 'isCounting'>;

export const useCallEnd = ({
  meetingKey,
  endAt,
  isAdHoc,
  title,
  segmentCount,
  isCounting,
  lastActive,
}: Params): CallEnd | null => {
  const upcoming = useCallChipTranscribeStore((state) => state.upcoming);
  const isHeld = useCallPresenceStore((state) =>
    isCallHeldOf({ families: state.snapshot?.families ?? [] }),
  );
  const [clock, setClock] = useState<LineClock | null>(null);
  const latestTitle = useRef(title);
  const latestCounting = useRef<Counting>({ segmentCount, isCounting });
  const latestCallEnd = useRef<CallEnd | null>(null);
  const seenAt = useRef(Date.now());
  const isStopping = useRef(false);
  latestTitle.current = title;
  latestCounting.current = { segmentCount, isCounting };

  useEffect(() => {
    if (meetingKey === null) {
      setClock(null);
      return;
    }
    const now = Date.now();
    setClock((current) =>
      lineClockOf({ clock: current, meetingKey, segmentCount, isCounting, wasAsleep: false, now }),
    );
  }, [meetingKey, segmentCount, isCounting]);

  const callEnd = useMemo(() => {
    if (meetingKey === null || clock === null || clock.meetingKey !== meetingKey) {
      return null;
    }
    return callEndOf({
      endAt,
      isAdHoc,
      isHeld,
      isNoLineEndOn: CALL_END_LIMITS.isNoLineEndOn,
      nextStart:
        endAt === null
          ? null
          : nextCallStartOf({ calls: upcoming, endAt: isAdHoc ? clock.since : endAt }),
      lastLineAt: clock.isCounting ? clock.lastLineAt : null,
      since: clock.since,
    });
  }, [meetingKey, endAt, isAdHoc, isHeld, upcoming, clock]);
  latestCallEnd.current = callEnd;

  useEffect(() => {
    if (meetingKey === null) {
      return;
    }
    seenAt.current = Date.now();
    const check = (): void => {
      const now = Date.now();
      const wasAsleep = now - seenAt.current > CALL_END_LIMITS.asleepGapMs;
      seenAt.current = now;
      if (wasAsleep) {
        const latest = latestCounting.current;
        setClock((current) =>
          lineClockOf({
            clock: current,
            meetingKey,
            segmentCount: latest.segmentCount,
            isCounting: latest.isCounting,
            wasAsleep,
            now,
          }),
        );
        return;
      }
      const due = latestCallEnd.current;
      if (due === null || now < due.stopAt || isStopping.current) {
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
  }, [meetingKey, lastActive]);

  return callEnd;
};
