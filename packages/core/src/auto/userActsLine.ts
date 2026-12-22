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

const FINISHED_TAIL =
  'This branch is finished. New work needs a new task: say so in one line and delegate no writer to it.';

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

type ActsLineParams = {
  readonly acts: ReadonlyArray<UserAct>;
  readonly isWaived?: boolean;
};

export const USER_ACTS_HEADER = 'WHAT CHANGED SINCE YOUR LAST TURN';

const endedTailOf = ({ acts, isWaived }: ActsLineParams): string => {
  const ended = acts.filter((act) => act.kind === 'pr_merged' || act.kind === 'pr_closed');
  if (ended.length === 0) {
    return '';
  }
  if (isWaived !== true) {
    return FINISHED_TAIL;
  }
  const word = ended.some((act) => act.kind === 'pr_merged') ? 'merged' : 'closed';
  return `The pull request is ${word}, the user chose to continue on this branch, so do the work here and open a new pull request.`;
};

export const userActsLineOf = ({ acts, isWaived = false }: ActsLineParams): string => {
  if (acts.length === 0) {
    return '';
  }
  const tail = endedTailOf({ acts, isWaived });
  return [
    USER_ACTS_HEADER,
    ...acts.map((act) => actLineOf({ act })),
    ...(tail === '' ? [] : [tail]),
  ].join('\n');
};
