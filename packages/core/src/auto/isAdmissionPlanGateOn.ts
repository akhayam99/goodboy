import type { AdmissionPermissions } from './admission';
import { levelGateOf } from './levelGate';

type Params = Readonly<{
  isPlanApprovalRequired: boolean;
  permissions: Pick<AdmissionPermissions, 'level'>;
}>;

export const isAdmissionPlanGateOn = ({ isPlanApprovalRequired, permissions }: Params): boolean =>
  isPlanApprovalRequired &&
  levelGateOf({
    level: permissions.level,
    decision: { kind: 'permission', action: 'approvePlan' },
  }) === 'ask';
