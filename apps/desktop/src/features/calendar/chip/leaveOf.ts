import type { CallPresenceFamily, MeetingPauseCause, MeetingRecorderState } from '@goodboy/types';

export type TrackedFamily = Readonly<{
  family: string;
  canEnd: boolean;
}>;

export type LeaveStep =
  | Readonly<{ kind: 'none' }>
  | Readonly<{ kind: 'left-call'; canEnd: boolean }>
  | Readonly<{ kind: 'back-in-call' }>
  | Readonly<{ kind: 'end' }>;

type Params = {
  readonly families: ReadonlyArray<CallPresenceFamily>;
  readonly tracked: TrackedFamily | null;
  readonly state: MeetingRecorderState;
  readonly pauseCause: MeetingPauseCause | null;
  readonly leaveEndAt: number | null;
  readonly keepGoingUntil: number | null;
  readonly isWakeHeld: boolean;
  readonly now: number;
};

const NONE: LeaveStep = { kind: 'none' };

type OtherParams = Pick<Params, 'families'> & {
  readonly tracked: TrackedFamily;
  readonly goneAt: number;
};

const isOtherCallStarted = ({ families, tracked, goneAt }: OtherParams): boolean =>
  families.some(
    (family) =>
      family.family !== tracked.family &&
      family.isMeasured &&
      family.phase === 'present' &&
      family.startedAtMs >= goneAt,
  );

export const leaveOf = ({
  families,
  tracked,
  state,
  pauseCause,
  leaveEndAt,
  keepGoingUntil,
  isWakeHeld,
  now,
}: Params): LeaveStep => {
  if (tracked === null) {
    return NONE;
  }
  const own = families.find((family) => family.family === tracked.family);
  const isHere = own?.phase === 'present';
  if (state === 'recording') {
    const isKept = keepGoingUntil !== null && now < keepGoingUntil;
    return isHere || isKept ? NONE : { kind: 'left-call', canEnd: tracked.canEnd };
  }
  if (state !== 'paused' || pauseCause !== 'left') {
    return NONE;
  }
  if (isHere) {
    return { kind: 'back-in-call' };
  }
  if (isOtherCallStarted({ families, tracked, goneAt: own?.goneAtMs ?? 0 })) {
    return { kind: 'end' };
  }
  if (leaveEndAt !== null && now >= leaveEndAt && !isWakeHeld) {
    return { kind: 'end' };
  }
  return NONE;
};
