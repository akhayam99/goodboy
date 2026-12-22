export const USER_ACT_KINDS = [
  'pr_merged',
  'pr_closed',
  'branch_switched',
  'rebase_requested',
  'project_detached',
] as const;

export type UserActKind = (typeof USER_ACT_KINDS)[number];

export type UserAct = Readonly<{
  kind: UserActKind;
  name: string | null;
  number: number | null;
}>;

type ActParams = {
  readonly act: UserAct;
};

const actAreaOf = ({ act }: ActParams): string => (act.name === null ? 'a project' : act.name);

const actSubjectOf = ({ act }: ActParams): string => (act.name === null ? 'A project' : act.name);

const actPullRequestOf = ({ act }: ActParams): string =>
  act.number === null ? 'pull request' : `pull request #${act.number}`;

const actLineOf = ({ act }: ActParams): string => {
  switch (act.kind) {
    case 'pr_merged':
      return `The ${actPullRequestOf({ act })} of ${actAreaOf({ act })} was merged.`;
    case 'pr_closed':
      return `The ${actPullRequestOf({ act })} of ${actAreaOf({ act })} was closed without a merge.`;
    case 'branch_switched':
      return `The branch of ${actAreaOf({ act })} was switched.`;
    case 'rebase_requested':
      return `${actSubjectOf({ act })} was rebased.`;
    case 'project_detached':
      return `${actSubjectOf({ act })} was detached from this task.`;
    default: {
      const unreachable: never = act.kind;
      return unreachable;
    }
  }
};

export type UserActsScope = Readonly<{
  finishedNames: ReadonlyArray<string>;
  liveNames: ReadonlyArray<string>;
}>;

type ActsLineParams = {
  readonly acts: ReadonlyArray<UserAct>;
  readonly isWaived?: boolean;
  readonly scope?: UserActsScope;
};

export const USER_ACTS_HEADER = 'WHAT CHANGED SINCE YOUR LAST TURN';

type NamesParams = {
  readonly names: ReadonlyArray<string>;
};

const finishedAreaOf = ({ names }: NamesParams): string => {
  if (names.length <= 1) {
    return names.join('');
  }
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
};

type TailParams = {
  readonly names: ReadonlyArray<string>;
  readonly liveNames: ReadonlyArray<string>;
};

const finishedTailOf = ({ names, liveNames }: TailParams): string => {
  const area = finishedAreaOf({ names });
  const live =
    liveNames.length === 0
      ? ''
      : ` ${finishedAreaOf({ names: liveNames })} ${liveNames.length === 1 ? 'is' : 'are'} still live: work there goes on as usual.`;
  return `This branch is finished in ${area}. New work needs a new task: say so in one line and delegate no writer to ${area}.${live}`;
};

const endedTailOf = ({ acts, isWaived, scope }: ActsLineParams): string => {
  const ended = acts.filter((act) => act.kind === 'pr_merged' || act.kind === 'pr_closed');
  if (ended.length === 0) {
    return '';
  }
  if (isWaived === true) {
    const word = ended.some((act) => act.kind === 'pr_merged') ? 'merged' : 'closed';
    return `The pull request is ${word}, the user chose to continue on this branch, so do the work here and open a new pull request.`;
  }
  const standing =
    scope === undefined
      ? ended
      : ended.filter((act) => act.name === null || scope.finishedNames.includes(act.name));
  if (standing.length === 0) {
    return '';
  }
  const names = [...new Set(standing.flatMap((act) => (act.name === null ? [] : [act.name])))];
  if (names.length === 0) {
    return 'This branch is finished. New work needs a new task: say so in one line and delegate no writer to it.';
  }
  return finishedTailOf({
    names,
    liveNames: scope?.liveNames ?? [],
  });
};

export const userActsLineOf = ({ acts, isWaived = false, scope }: ActsLineParams): string => {
  if (acts.length === 0) {
    return '';
  }
  const tail = endedTailOf({ acts, isWaived, ...(scope !== undefined && { scope }) });
  return [
    USER_ACTS_HEADER,
    ...acts.map((act) => actLineOf({ act })),
    ...(tail === '' ? [] : [tail]),
  ].join('\n');
};
