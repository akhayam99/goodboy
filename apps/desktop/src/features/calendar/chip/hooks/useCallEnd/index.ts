import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import type { CallPresenceFamily, MeetingRecorderSnapshot } from '@goodboy/types';
import { startPoll } from '../../../../../shared/lib/usePoll/startPoll';
import { meetingRecorderCommands } from '../../../../meeting-recorder/meetingRecorderCommands';
import { callChipCommands } from '../../callChipCommands';
import type { TranscribeAction } from '../../callChipTranscribeTypes';
import type { ChipCall } from '../../callChipTypes';
import type { CallEnd } from '../../callEndOf';
import { CALL_END_LIMITS } from '../../callEndLimits';
import { callEndOfClock } from '../../callEndOfClock';
import { isMainWindow } from '../../../../workspace/window';
import { useCallChipTranscribeStore } from '../../callChipTranscribeStore';
import { useCallPresenceStore } from '../../callPresenceStore';
import { isAutoStopDueOf } from '../../isAutoStopDueOf';
import { isCallHeldOf } from '../../isCallHeldOf';
import { isTrackedGoneOf } from '../../isTrackedGoneOf';
import { isWakeEndOf } from '../../isWakeEndOf';
import { leaveOf, type LeaveStep, type TrackedFamily } from '../../leaveOf';
import { lineClockOf, type LineClock } from '../../lineClockOf';
import { reportChipError } from '../../reportChipError';
import { runTranscribeAction } from '../../runTranscribeAction';
import { trackedFamilyOf } from '../../trackedFamilyOf';

const CHECK_EVERY_MS = 15_000;
const REJOINED_NOTE_MS = 20_000;
const NO_FAMILIES: ReadonlyArray<CallPresenceFamily> = [];

type Params = {
  readonly meetingKey: string | null;
  readonly endAt: number | null;
  readonly isAdHoc: boolean;
  readonly title: string;
  readonly segmentCount: number;
  readonly isCounting: boolean;
  readonly snapshot: MeetingRecorderSnapshot | null;
  readonly lastActive: MutableRefObject<MeetingRecorderSnapshot | null>;
};

type Counting = Pick<Params, 'segmentCount' | 'isCounting'>;

type Acted = Readonly<{
  kind: LeaveStep['kind'];
  revision: number;
}>;

type StopParams = {
  readonly isLeaveEnd: boolean;
};

type EndInputs = Readonly<{
  endAt: number | null;
  isAdHoc: boolean;
  isHeld: boolean;
  upcoming: ReadonlyArray<ChipCall>;
}>;

export const useCallEnd = ({
  meetingKey,
  endAt,
  isAdHoc,
  title,
  segmentCount,
  isCounting,
  snapshot,
  lastActive,
}: Params): CallEnd | null => {
  const upcoming = useCallChipTranscribeStore((state) => state.upcoming);
  const families = useCallPresenceStore((state) => state.snapshot?.families ?? NO_FAMILIES);
  const isWatching = useCallPresenceStore((state) => state.snapshot?.isWatching === true);
  const isHeld = useMemo(() => isCallHeldOf({ families }), [families]);
  const [clock, setClock] = useState<LineClock | null>(null);
  const latestTitle = useRef(title);
  const latestCounting = useRef<Counting>({ segmentCount, isCounting });
  const latestCallEnd = useRef<CallEnd | null>(null);
  const latestClock = useRef<LineClock | null>(null);
  const latestEndInputs = useRef<EndInputs>({ endAt, isAdHoc, isHeld, upcoming });
  const latestRecorder = useRef(snapshot);
  const latestFamilies = useRef(families);
  const latestWatching = useRef(isWatching);
  const tracked = useRef<TrackedFamily | null>(null);
  const acted = useRef<Acted | null>(null);
  const wakeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seenAt = useRef(Date.now());
  const isStopping = useRef(false);
  const isActing = useRef(false);
  const isWakeHeld = useRef(false);
  const step = useRef<() => void>(() => undefined);
  latestTitle.current = title;
  latestCounting.current = { segmentCount, isCounting };
  latestRecorder.current = snapshot;
  latestFamilies.current = families;
  latestWatching.current = isWatching;
  latestEndInputs.current = { endAt, isAdHoc, isHeld, upcoming };
  const recorderState = snapshot?.state ?? 'idle';
  const pauseCause = snapshot?.pauseCause ?? null;
  const leftAt = snapshot?.leftAt ?? null;
  const rejoinUntil = snapshot?.rejoinUntil ?? null;
  const leaveEndAt = snapshot?.leaveEndAt ?? null;
  const keepGoingUntil = snapshot?.keepGoingUntil ?? null;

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
    return callEndOfClock({
      clock,
      endAt,
      isAdHoc,
      isHeld,
      upcoming,
      leftAt,
      leaveEndAt,
      keptUntil: keepGoingUntil,
    });
  }, [meetingKey, endAt, isAdHoc, isHeld, upcoming, clock, leftAt, leaveEndAt, keepGoingUntil]);
  latestCallEnd.current = callEnd;
  latestClock.current = clock;

  useEffect(() => {
    if (meetingKey === null) {
      tracked.current = null;
      acted.current = null;
      return;
    }
    if (!isMainWindow()) {
      return;
    }
    const isLeft = recorderState === 'paused' && pauseCause === 'left';
    if (tracked.current === null && (recorderState === 'recording' || isLeft)) {
      tracked.current = trackedFamilyOf({ families, isLeft });
    }
  }, [meetingKey, recorderState, pauseCause, families]);

  useEffect(() => {
    if (meetingKey === null) {
      return;
    }
    const stopNow = ({ isLeaveEnd }: StopParams): void => {
      if (isStopping.current) {
        return;
      }
      isStopping.current = true;
      meetingRecorderCommands
        .state()
        .then((fresh) => {
          const now = Date.now();
          const known = latestClock.current;
          const clockNow =
            known === null || known.meetingKey !== meetingKey || fresh.segmentCount <= known.count
              ? known
              : lineClockOf({
                  clock: known,
                  meetingKey,
                  segmentCount: fresh.segmentCount,
                  isCounting: fresh.state === 'recording',
                  wasAsleep: false,
                  now,
                });
          if (clockNow !== known) {
            setClock((current) => (current === known ? clockNow : current));
          }
          const callEndNow =
            clockNow === null || clockNow.meetingKey !== meetingKey
              ? null
              : callEndOfClock({
                  ...latestEndInputs.current,
                  clock: clockNow,
                  leftAt: fresh.leftAt,
                  leaveEndAt: fresh.leaveEndAt,
                  keptUntil: fresh.keepGoingUntil,
                });
          if (!isAutoStopDueOf({ fresh, meetingKey, isLeaveEnd, callEnd: callEndNow, now })) {
            return undefined;
          }
          return meetingRecorderCommands.stop({ meetingKey }).then(() =>
            runTranscribeAction({
              action: { kind: 'recorder', op: 'stop', meetingKey, isAuto: true },
              snapshot: lastActive.current,
              title: latestTitle.current,
              now: Date.now(),
            }),
          );
        })
        .catch((error: unknown) => reportChipError({ title: "Couldn't stop transcribing", error }))
        .finally(() => {
          isStopping.current = false;
        });
    };
    step.current = (): void => {
      const recorder = latestRecorder.current;
      if (recorder === null || isActing.current) {
        return;
      }
      const next = leaveOf({
        families: latestFamilies.current,
        tracked: tracked.current,
        isWatching: latestWatching.current,
        state: recorder.state,
        pauseCause: recorder.pauseCause,
        leftAt: recorder.leftAt,
        rejoinUntil: recorder.rejoinUntil,
        leaveEndAt: recorder.leaveEndAt,
        keepGoingUntil: recorder.keepGoingUntil,
        isWakeHeld: isWakeHeld.current,
        now: Date.now(),
      });
      if (next.kind === 'none') {
        return;
      }
      if (next.kind === 'end') {
        stopNow({ isLeaveEnd: true });
        return;
      }
      if (acted.current?.kind === next.kind && acted.current.revision === recorder.revision) {
        return;
      }
      isActing.current = true;
      const action: TranscribeAction =
        next.kind === 'left-call'
          ? { kind: 'left-call', meetingKey, canEnd: next.canEnd }
          : { kind: 'back-in-call', meetingKey };
      callChipCommands
        .act({ action })
        .then(() => {
          acted.current = { kind: next.kind, revision: recorder.revision };
          if (next.kind === 'back-in-call') {
            useCallChipTranscribeStore.setState({
              note: { kind: 'rejoined', until: Date.now() + REJOINED_NOTE_MS },
            });
          }
        })
        .catch((error: unknown) =>
          reportChipError({ title: "Couldn't follow the call on the chip", error }),
        )
        .finally(() => {
          isActing.current = false;
        });
    };
    seenAt.current = Date.now();
    const check = (): void => {
      const now = Date.now();
      const gapMs = now - seenAt.current;
      const wasAsleep = gapMs > CALL_END_LIMITS.asleepGapMs;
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
        const watched = tracked.current;
        if (watched === null) {
          return;
        }
        isWakeHeld.current = true;
        const isFirstGone = isTrackedGoneOf({
          families: latestFamilies.current,
          tracked: watched,
          isWatching: latestWatching.current,
        });
        wakeTimer.current = setTimeout(() => {
          isWakeHeld.current = false;
          const isSecondGone = isTrackedGoneOf({
            families: latestFamilies.current,
            tracked: watched,
            isWatching: latestWatching.current,
          });
          const recorder = latestRecorder.current;
          const isEnd =
            recorder !== null &&
            isWakeEndOf({
              isFirstGone,
              isSecondGone,
              gapMs,
              state: recorder.state,
              pauseCause: recorder.pauseCause,
              tracked: watched,
            });
          if (isEnd) {
            stopNow({ isLeaveEnd: true });
            return;
          }
          step.current();
        }, CALL_END_LIMITS.wakeReadGapMs);
        return;
      }
      step.current();
      const due = latestCallEnd.current;
      if (due === null || now < due.stopAt || isWakeHeld.current) {
        return;
      }
      if (due.reason === 'left' && !isMainWindow()) {
        return;
      }
      stopNow({ isLeaveEnd: due.reason === 'left' });
    };
    const stopPoll = startPoll({
      run: check,
      everyMs: CHECK_EVERY_MS,
      gate: 'always',
      isImmediate: false,
    });
    return () => {
      stopPoll();
      isWakeHeld.current = false;
      if (wakeTimer.current !== null) {
        clearTimeout(wakeTimer.current);
        wakeTimer.current = null;
      }
      step.current = () => undefined;
    };
  }, [meetingKey, lastActive]);

  useEffect(() => {
    step.current();
  }, [
    meetingKey,
    families,
    isWatching,
    recorderState,
    pauseCause,
    leftAt,
    rejoinUntil,
    leaveEndAt,
    keepGoingUntil,
  ]);

  return callEnd;
};
