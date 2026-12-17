import {
  AUTO_HOST_ACTIONS_MAX,
  hostActionKeyOf,
  hostActionsLeftOutOf,
  hostActionsOf,
  type HostAction,
  type HostActionOutcome,
} from '@goodboy/core/auto';
import type { AutoTree } from '@goodboy/db';
import type { AgentVerbContext } from '../verbContext';

type Params = Readonly<{
  ctx: AgentVerbContext;
  tree: AutoTree;
  mountId: string;
  assistantText: string;
  role: 'scribe' | 'git';
}>;

export type ScribeHostActions = Readonly<{
  outcomes: ReadonlyArray<HostActionOutcome>;
  line: string | null;
  isFailed: boolean;
  askedBranches: ReadonlyArray<string>;
}>;

const GIT_KINDS: ReadonlyArray<HostAction['kind']> = ['retarget', 'close', 'deleteBranch'];

type AllowedParams = {
  readonly action: HostAction;
  readonly role: 'scribe' | 'git';
};

const isAllowedFor = ({ action, role }: AllowedParams): boolean =>
  GIT_KINDS.includes(action.kind) === (role === 'git');

export const scribeHostActionsOf = async ({
  ctx,
  tree,
  mountId,
  assistantText,
  role,
}: Params): Promise<ScribeHostActions> => {
  const actions = hostActionsOf({ text: assistantText }).filter((action) =>
    isAllowedFor({ action, role }),
  );
  const outcomes: HostActionOutcome[] = [];
  const askedBranches: string[] = [];
  for (const action of actions) {
    const outcome = await ctx.ports.performHostAction({
      sessionId: tree.sessionId,
      mountId,
      action,
      key: hostActionKeyOf({ treeId: tree.id, action }),
    });
    outcomes.push(outcome);
    if (outcome.kind === 'asked' && action.kind === 'deleteBranch') {
      askedBranches.push(action.name);
    }
  }
  const leftOut = hostActionsLeftOutOf({ text: assistantText });
  const lines = [
    ...outcomes.map((outcome) => outcome.line),
    ...(leftOut === 0
      ? []
      : [
          `${leftOut} more marked actions were not published: at most ${AUTO_HOST_ACTIONS_MAX} run in one turn. Hand the rest to a ${role === 'git' ? 'git agent' : 'scribe'}`,
        ]),
  ];
  return {
    outcomes,
    line: lines.length === 0 ? null : lines.join('. '),
    isFailed: outcomes.some(
      (outcome) => outcome.kind === 'failed' || outcome.kind === 'unsupported',
    ),
    askedBranches,
  };
};
