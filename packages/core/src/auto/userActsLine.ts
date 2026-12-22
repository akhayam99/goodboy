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

const actPullRequestOf = ({ act }: ActParams): string =>
  act.number === null ? 'pull request' : `pull request #${act.number}`;

const actLineOf = ({ act }: ActParams): string => {
  switch (act.kind) {
    case 'pr_merged':
      return `The user merged the ${actPullRequestOf({ act })} of ${actAreaOf({ act })}. ${FINISHED_TAIL}`;
    case 'pr_closed':
      return `The user closed the ${actPullRequestOf({ act })} of ${actAreaOf({ act })} without merging it. ${FINISHED_TAIL}`;
    case 'branch_switched':
      return `The user switched the branch of ${actAreaOf({ act })}.`;
    case 'rebase_requested':
      return `The user rebased ${actAreaOf({ act })}.`;
    case 'project_detached':
      return `The user detached ${actAreaOf({ act })} from this task.`;
    default: {
      const unreachable: never = act.kind;
      return unreachable;
    }
  }
};

type ActsLineParams = {
  readonly acts: ReadonlyArray<UserAct>;
};

export const USER_ACTS_HEADER = 'WHAT THE USER DID BY HAND SINCE YOUR LAST TURN';

export const userActsLineOf = ({ acts }: ActsLineParams): string => {
  if (acts.length === 0) {
    return '';
  }
  return [USER_ACTS_HEADER, ...acts.map((act) => actLineOf({ act }))].join('\n');
};
