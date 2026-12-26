import type { currentMergeGuardPort } from '../../../../../features/auto/mergeGuardPort';
import { readSnapshot } from '../../readSnapshot';
import type { AgentVerbContext } from '../../verbContext';
import { withMergeHeld } from './withMergeHeld';

type Params = {
  readonly ctxOf: () => AgentVerbContext;
};

export const guardBranchPush =
  ({ ctxOf }: Params): NonNullable<ReturnType<typeof currentMergeGuardPort>> =>
  async ({ sha, push, ...place }) => {
    const ctx = ctxOf();
    const { worktreePath } = place;
    const head = sha ?? (await readSnapshot({ ports: ctx.ports, worktreePath }))?.head ?? null;
    return withMergeHeld({
      ctx,
      place,
      sha: head ?? '',
      push,
      isOnline: ({ outcome }) => outcome.ok && head !== null,
      refused: ({ reason }) => ({
        ok: false,
        reason: 'failed',
        error: `Nothing was pushed. ${reason}`,
      }),
    });
  };
