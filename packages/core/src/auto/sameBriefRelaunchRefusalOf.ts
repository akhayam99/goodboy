import { DELIVERED_WITH_NOTE_REASON } from './result';
import type { AutoDelegationRole } from './roles';

export const AUTO_SAME_BRIEF_RELAUNCHES = 1;

const SPACE_RUN_RE = /\s+/g;
const UNFINISHED_OUTCOMES: ReadonlySet<string> = new Set(['failed', 'blocked', 'timed_out']);

export type BriefTarget = Readonly<{
  mountId: unknown;
  branch: unknown;
}>;

export type EarlierBrief = Readonly<{
  role: string;
  task: unknown;
  target: BriefTarget;
  isFresh: boolean;
  outcome: string | null;
  reason: string | null;
}>;

type Params = Readonly<{
  role: AutoDelegationRole;
  task: string;
  target: BriefTarget;
  earlier: ReadonlyArray<EarlierBrief>;
}>;

type KeyParams = {
  readonly text: string;
};

const briefKeyOf = ({ text }: KeyParams): string =>
  text.toLowerCase().replace(SPACE_RUN_RE, ' ').trim();

type EndedParams = {
  readonly brief: EarlierBrief;
};

const isEndedShort = ({ brief }: EndedParams): boolean =>
  (brief.outcome !== null && UNFINISHED_OUTCOMES.has(brief.outcome)) ||
  brief.reason === DELIVERED_WITH_NOTE_REASON;

type SameTargetParams = {
  readonly left: BriefTarget;
  readonly right: BriefTarget;
};

const isSameTarget = ({ left, right }: SameTargetParams): boolean =>
  left.mountId === right.mountId && left.branch === right.branch;

export const sameBriefRelaunchRefusalOf = ({
  role,
  task,
  target,
  earlier,
}: Params): string | null => {
  const key = briefKeyOf({ text: task });
  const same = earlier.filter(
    (brief) =>
      brief.isFresh &&
      brief.role === role &&
      isSameTarget({ left: brief.target, right: target }) &&
      typeof brief.task === 'string' &&
      briefKeyOf({ text: brief.task }) === key &&
      isEndedShort({ brief }),
  );
  const last = same.at(-1);
  if (same.length <= AUTO_SAME_BRIEF_RELAUNCHES || last === undefined) {
    return null;
  }
  const why = last.reason === null ? '' : ` (${last.reason})`;
  return `the ${role} role already ran this same brief ${same.length} times and came back ${last.outcome ?? 'short'}${why}, so it would end the same way. Change the brief to what this role can do, or hand it to the role that can, and tell the user in one line. It was started anyway.`;
};
