import type { AutoArtifactLedgerRow } from '@goodboy/db';
import { levelGateOf, type AutoLevel } from '@goodboy/core/auto';

type Params = {
  readonly row: AutoArtifactLedgerRow;
  readonly level: AutoLevel | undefined;
};

export const planAwaitsYou = ({ row, level }: Params): boolean =>
  row.artifact.kind === 'plan' &&
  row.artifact.approvalState === 'needs_approval' &&
  row.artifact.openReviseDelegationId === null &&
  row.status === 'active' &&
  (level === undefined ||
    levelGateOf({ level, decision: { kind: 'permission', action: 'approvePlan' } }) === 'ask');
