import { JOBS, type AutoJobName, type AutoPermissionSet } from './jobs';

export type CrossingPath = 'sub' | 'handover' | 'noted';

export type CrossingSide = Readonly<{
  job: AutoJobName;
  area: string | null;
}>;

type PathParams = {
  readonly caller: CrossingSide;
  readonly target: CrossingSide;
  readonly isCallerSub: boolean;
  readonly isLive: boolean;
};

const SET_RANK = {
  read: 0,
  text: 1,
  write: 2,
  history: 2,
} as const satisfies Readonly<Record<AutoPermissionSet, number>>;

export const crossingPathOf = ({
  caller,
  target,
  isCallerSub,
  isLive,
}: PathParams): CrossingPath => {
  if (isCallerSub) {
    return 'noted';
  }
  if (!isLive) {
    return 'handover';
  }
  const targetSet = JOBS[target.job].set;
  const isBelow = SET_RANK[targetSet] <= SET_RANK[JOBS[caller.job].set];
  if (!isBelow) {
    return 'handover';
  }
  if (targetSet === 'read') {
    return 'sub';
  }
  const isSameArea = target.area === null || caller.area === null || target.area === caller.area;
  return isSameArea ? 'sub' : 'handover';
};
