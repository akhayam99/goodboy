import {
  brandId,
  type AgentId,
  type ArtifactProvenance,
  type IsoDateTime,
  type MountId,
  type SessionId,
} from '@goodboy/types';
import type { MockFixtureReaders, MockMountDiffStat } from '../../../shared/lib/mockFixtures';

type MountDiffStatParams = Parameters<MockFixtureReaders['mountDiffStat']>[0];
type ArtifactProvenanceParams = Parameters<MockFixtureReaders['artifactProvenance']>[0];

const MOCK_MOUNT_DIFF_STATS = new Map([
  ['/mock/northwind/api', { additions: 148, deletions: 37, files: 6 }],
  ['/mock/northwind/storefront-web', { additions: 286, deletions: 64, files: 12 }],
  ['/mock/northwind/website', { additions: 73, deletions: 19, files: 3 }],
  ['/mock/northwind/workflow/api', { additions: 120, deletions: 18, files: 4 }],
  ['/mock/northwind/workflow/storefront-web', { additions: 64, deletions: 9, files: 2 }],
  ['~/code/harborline/ledger-core-rounding', { additions: 312, deletions: 148, files: 16 }],
  ['~/code/harborline/ledger-core-postings', { additions: 187, deletions: 42, files: 8 }],
  [
    '~/code/harborline/ledger-core-rounding-bulk',
    { additions: 12842, deletions: 10406, files: 48 },
  ],
  ['~/code/harborline/ledger-core-postings-bulk', { additions: 99999, deletions: 101, files: 48 }],
  ['~/code/harborline/ledger-core-backfill', { additions: 96, deletions: 23, files: 4 }],
  ['~/code/harborline/notify-relay-backoff', { additions: 74, deletions: 31, files: 3 }],
  ['~/code/harborline/payments-api-idempotency', { additions: 224, deletions: 58, files: 10 }],
  ['~/code/harborline/payments-api-backfill', { additions: 47, deletions: 12, files: 2 }],
  ['~/code/harborline/notify-relay-retry-state', { additions: 41, deletions: 6, files: 1 }],
  ['/mock/harborline/payments-api/worktrees/0', { additions: 1882, deletions: 17, files: 48 }],
  ['/mock/harborline/ledger-core/worktrees/1', { additions: 214, deletions: 9, files: 7 }],
  ['/mock/harborline/notify-relay/worktrees/2', { additions: 61, deletions: 4, files: 2 }],
  ['/mock/cascadia/payments-api-webhook-credits', { additions: 224, deletions: 58, files: 10 }],
  ['/mock/cascadia/notify-relay-webhook-credits', { additions: 41, deletions: 6, files: 1 }],
  [
    '~/code/harborline/payments-api-fix-duplicate-credit',
    { additions: 142, deletions: 37, files: 6 },
  ],
]);

export const mockMountDiffStat = ({
  worktreePath,
}: MountDiffStatParams): MockMountDiffStat | null =>
  MOCK_MOUNT_DIFF_STATS.get(worktreePath) ?? null;

const MOCK_ARTIFACT_PROVENANCE = new Map<string, ArtifactProvenance>([
  [
    'mock-artifact-agent-wireframe-scouting',
    {
      agentId: 'mock-artifact-agent-wireframe-scouting' as AgentId,
      sessionId: 'mock-artifact-session-ledger' as SessionId,
      kind: 'wireframe',
      brief: 'Draw the operator flow for reviewing a settlement batch at high fidelity.',
      evidence: [],
      omissions: [],
      designProfileSummary: null,
      hasDesignEvidence: true,
      phase: 'gathering',
      scoutPlan: [
        {
          roleId: 'screens-and-routes',
          mountId: 'mock-artifact-mount-ledger' as MountId,
          root: '~/code/harborline/ledger-core-rounding',
          reason: 'the batch list and the exception drawer already exist in this repo',
          agentId: 'mock-artifact-agent-scout-screens' as AgentId,
        },
        {
          roleId: 'data-and-contracts',
          mountId: 'mock-artifact-mount-relay' as MountId,
          root: '~/code/harborline/notify-relay-backoff',
          reason: 'the batch state the screens read comes from the relay contract',
          agentId: 'mock-artifact-agent-scout-data' as AgentId,
        },
      ],
      mountIds: ['mock-artifact-mount-ledger' as MountId, 'mock-artifact-mount-relay' as MountId],
      target: 'desktop',
      deadlineAt: null,
      sourceWorkflowRunId: null,
      executingWorkflowRunId: null,
      createdAt: '2026-09-14T16:39:00.000Z' as IsoDateTime,
    },
  ],
]);

const U36_SHARED_WRITER = brandId<AgentId>({ value: 'mock-u36-c19-shared-writer' });

MOCK_ARTIFACT_PROVENANCE.set(U36_SHARED_WRITER, {
  agentId: U36_SHARED_WRITER,
  sessionId: brandId<SessionId>({ value: 'mock-c08-session' }),
  kind: 'report',
  brief: 'Explain how a retried webhook credits an account once.',
  evidence: [],
  omissions: [],
  designProfileSummary: null,
  hasDesignEvidence: false,
  phase: 'done',
  scoutPlan: [],
  mountIds: [
    brandId<MountId>({ value: 'mock-u36-mount-duplicate-credit' }),
    brandId<MountId>({ value: 'mock-u36-mount-retry-budget' }),
  ],
  target: null,
  deadlineAt: null,
  sourceWorkflowRunId: null,
  executingWorkflowRunId: null,
  createdAt: brandId<IsoDateTime>({ value: '2026-10-16T14:40:00.000Z' }),
});

export const mockArtifactProvenance = ({
  agentId,
}: ArtifactProvenanceParams): ArtifactProvenance | null =>
  MOCK_ARTIFACT_PROVENANCE.get(agentId) ?? null;
