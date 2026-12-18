import type { AutoLedgerEntry } from './ledger';
import type { AutoLevel } from './level';
import { levelGateOf } from './levelGate';
import type { UserFacts } from './outboxPayload';

type Params = {
  readonly entries: ReadonlyArray<AutoLedgerEntry>;
  readonly level: AutoLevel;
};

export const waitingPlanOf = ({ entries, level }: Params): UserFacts['waitingPlan'] => {
  if (levelGateOf({ level, decision: { kind: 'permission', action: 'approvePlan' } }) === 'free') {
    return null;
  }
  const waiting = entries.filter(
    (entry) => entry.kind === 'plan' && entry.status === 'active' && entry.approval !== 'approved',
  );
  const plan = waiting[0];
  if (waiting.length !== 1 || plan === undefined) {
    return null;
  }
  return { artifactId: plan.artifactId, revision: plan.revision };
};
