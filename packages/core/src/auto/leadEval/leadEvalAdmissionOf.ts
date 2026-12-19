import type { AutoTree } from '@goodboy/db';
import { brandId } from '@goodboy/types';
import type { AgentId, AutoTreeId, SessionId } from '@goodboy/types';
import {
  diagnoseAdmission,
  type AdmissionChild,
  type AdmissionSnapshot,
  type AdmissionVerdict,
} from '../admission';
import type { AutoLevel } from '../level';
import { LEAD_PERMISSION_PRESETS } from '../permissions';
import type { AutoDelegationRole } from '../roles';

const NOW = 1_700_000_000_000;

export const LEAD_EVAL_ROOT = brandId<AgentId>({ value: 'agent-lead-root' });

const treeOf = (): AutoTree => ({
  id: brandId<AutoTreeId>({ value: 'tree-1' }),
  rootAgentId: LEAD_EVAL_ROOT,
  sessionId: brandId<SessionId>({ value: 'session-harborline' }),
  primaryMountId: 'mount-ledger-core',
  generation: 1,
  phase: 'deciding',
  phaseRev: 3,
  blockedReason: null,
  activeRunId: 'run-1',
  activeDeliveryId: null,
  isYieldRequested: false,
  stopState: 'none',
  capUsd: 5,
  turnsUsed: 1,
  delegationsUsed: 0,
  attemptsUsed: 0,
  noProgressStreak: 0,
  questionCycles: 0,
  grants: 0,
  createdAt: NOW,
  updatedAt: NOW,
  schedulerOwner: 'window-a',
  ownerLeaseExpiresAt: NOW + 30_000,
});

type AdmissionParams = {
  readonly level: AutoLevel;
  readonly callerAgentId: string;
  readonly roles: ReadonlyArray<AutoDelegationRole>;
};

export const leadEvalAdmissionOf = ({
  level,
  callerAgentId,
  roles,
}: AdmissionParams): AdmissionVerdict => {
  const snapshot: AdmissionSnapshot = {
    tree: treeOf(),
    ownerId: 'window-a',
    nowMs: NOW,
    callerAgentId,
    expectedGeneration: 1,
    expectedRunId: 'run-1',
    openChildAgentIds: [],
    remainingUsd: 5,
    artifacts: [],
    isPlanApprovalRequired: true,
    permissions: { addProject: LEAD_PERMISSION_PRESETS[level].addProject, level },
  };
  const children: ReadonlyArray<AdmissionChild> = roles.map((role, index) => ({
    childAgentId: `agent-${role}-${index + 1}`,
    role,
    reviseOf: null,
    inputArtifacts: [],
  }));
  return diagnoseAdmission({ snapshot, children });
};
