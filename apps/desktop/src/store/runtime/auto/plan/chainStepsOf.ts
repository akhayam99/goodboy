import type { DelegateChildSpec } from '@goodboy/core/auto';
import { listAutoDelegations, type AutoTree } from '@goodboy/db';
import type { AgentVerbContext } from '../verbContext';
import { readLeadPlan } from './readLeadPlan';

export type ChainStepsOfParams = Readonly<{
  ctx: AgentVerbContext;
  tree: AutoTree;
  children: ReadonlyArray<DelegateChildSpec>;
}>;

const LETTERS = 'abcdefghijklmnopqrstuvwxyz';

type NumberParams = {
  readonly step: unknown;
};

const stepNumberOf = ({ step }: NumberParams): number => {
  const match = typeof step === 'string' ? /^(\d{1,3})/.exec(step) : null;
  return match === null ? 0 : Number(match[1]);
};

export const chainStepsOf = async ({
  ctx,
  tree,
  children,
}: ChainStepsOfParams): Promise<ReadonlyArray<string | null>> => {
  if ((await readLeadPlan({ db: ctx.db, tree })) !== null) {
    return children.map(() => null);
  }
  const eligible = children.flatMap((child, slot) =>
    child.retryOf === null && child.forQuestion === null && child.step === null ? [slot] : [],
  );
  if (eligible.length === 0) {
    return children.map(() => null);
  }
  const existing = await listAutoDelegations({ db: ctx.db, treeId: tree.id });
  const next =
    Math.max(0, ...existing.map((row) => stepNumberOf({ step: row.request['step'] }))) + 1;
  return children.map((_, slot) => {
    const index = eligible.indexOf(slot);
    if (index < 0) {
      return null;
    }
    return eligible.length === 1 ? `${next}` : `${next}${LETTERS[index] ?? ''}`;
  });
};
