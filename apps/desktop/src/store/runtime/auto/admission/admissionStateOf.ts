import {
  startWaitOf,
  type AdmissionPermissions,
  type AutoDelegationRole,
} from '@goodboy/core/auto';

export type AdmissionStateParams = Readonly<{
  permissions: Pick<AdmissionPermissions, 'level'>;
  role: AutoDelegationRole;
  isConfirmForced: boolean;
  isProposal?: boolean;
}>;

export const admissionStateOf = ({
  permissions,
  role,
  isConfirmForced,
  isProposal = false,
}: AdmissionStateParams): 'accepted' | 'awaiting_confirm' =>
  startWaitOf({ level: permissions.level, role, isProposal, isQuestion: isConfirmForced }) === 'ask'
    ? 'awaiting_confirm'
    : 'accepted';
