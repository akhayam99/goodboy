import { hostActionKeyOf, hostActionsOf, type HostActionOutcome } from '@goodboy/core/auto';
import type { AutoTree } from '@goodboy/db';
import type { AgentVerbContext } from '../verbContext';

type Params = Readonly<{
  ctx: AgentVerbContext;
  tree: AutoTree;
  mountId: string;
  assistantText: string;
}>;

export type ScribeHostActions = Readonly<{
  outcomes: ReadonlyArray<HostActionOutcome>;
  line: string | null;
  isFailed: boolean;
}>;

export const scribeHostActionsOf = async ({
  ctx,
  tree,
  mountId,
  assistantText,
}: Params): Promise<ScribeHostActions> => {
  const actions = hostActionsOf({ text: assistantText });
  const outcomes: HostActionOutcome[] = [];
  for (const action of actions) {
    outcomes.push(
      await ctx.ports.performHostAction({
        sessionId: tree.sessionId,
        mountId,
        action,
        key: hostActionKeyOf({ treeId: tree.id, action }),
      }),
    );
  }
  return {
    outcomes,
    line: outcomes.length === 0 ? null : outcomes.map((outcome) => outcome.line).join('. '),
    isFailed: outcomes.some(
      (outcome) => outcome.kind === 'failed' || outcome.kind === 'unsupported',
    ),
  };
};
