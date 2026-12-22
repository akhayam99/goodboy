import {
  brandId,
  type Agent,
  type AgentId,
  type ArtifactComment,
  type ArtifactId,
  type ArtifactStatus,
  type IsoDateTime,
  type PlanWithCount,
  type ProviderRunId,
  type ReportArtifact,
  type SessionArtifact,
  type SessionId,
  type WireframeArtifact,
} from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import type { AppStore } from '../../../../../store/store';
import { aPlan, aStoredPlan } from '../../../../../test/planFixtures';
import type { CaseWorld, WorldBuilder, WorldParams } from './caseWorld';
import { worldOf } from './worldOf';

type FxParams = Pick<WorldParams, 'fx'>;

const AT = brandId<IsoDateTime>({ value: '2026-12-15T10:05:00.000Z' });

const PART_TITLES = ['Guard the retry', 'Store the delivery key'];

type BaseParams = {
  readonly id: string;
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly title: string;
};

const baseOf = ({ id, sessionId, agentId, title }: BaseParams) => ({
  id: brandId<ArtifactId>({ value: id }),
  sessionId,
  agentId,
  workflowRunId: null,
  schemaVersion: 1,
  title,
  status: 'active' as const,
  revision: 1,
  sourceTurnId: null,
  createdAt: AT,
  updatedAt: AT,
  openedAt: null,
});

const reportOf = (params: BaseParams): ReportArtifact => ({
  ...baseOf(params),
  kind: 'report',
  sourceFormat: 'markdown',
  sourceText: '# Webhook retries',
  metadata: { reportType: 'session-summary' },
});

const wireframeOf = (params: BaseParams): WireframeArtifact => ({
  ...baseOf(params),
  kind: 'wireframe',
  sourceFormat: 'json',
  sourceText: '{}',
  metadata: { fidelity: 'low', designProfile: {} },
});

type OpenParams = FxParams & {
  readonly artifact: SessionArtifact;
  readonly plan?: PlanWithCount;
  readonly state?: Partial<AppStore>;
};

const openWorldOf = ({ fx, artifact, plan, state = {} }: OpenParams): CaseWorld =>
  worldOf({
    state: {
      agentTurnState: {},
      sessionArtifacts: { [artifact.sessionId]: [artifact] },
      sessionPlans: plan === undefined ? {} : { [plan.sessionId]: [plan] },
      activeLens: { ...fx.state.activeLens, [artifact.sessionId]: 'plans' },
      focusedArtifactId: { [artifact.sessionId]: artifact.id },
      ...state,
    },
  });

type ReportParams = FxParams & {
  readonly status: ArtifactStatus;
};

const reportWorldOf = ({ fx, status }: ReportParams): CaseWorld =>
  openWorldOf({
    fx,
    artifact: {
      ...reportOf({
        id: 'report-webhooks',
        sessionId: fx.s2.id,
        agentId: fx.a2.id,
        title: 'Webhook retries on payments-api',
      }),
      status,
    },
  });

type RunnerParams = FxParams & {
  readonly hasRunner: boolean;
};

const planWorldOf = ({ fx, hasRunner }: RunnerParams): CaseWorld => {
  const runner = anAgent({ sessionId: fx.s2.id, kind: 'implementer', name: 'Run the plan' });
  const children = PART_TITLES.map((title, ordinal): Agent =>
    anAgent({
      sessionId: fx.s2.id,
      parentAgentId: runner.id,
      kind: 'implementer',
      name: title,
      ordinal,
    }),
  );
  const plan = aPlan({
    id: brandId<ArtifactId>({ value: 'plan-webhook-retry' }),
    sessionId: fx.s2.id,
    agentId: fx.a2.id,
    title: 'Retry-safe webhook credits',
    clusters: PART_TITLES.map((title, index) => ({
      id: `part-${index + 1}`,
      title,
      instructions: `${title} in payments-api`,
    })),
    ...(hasRunner && {
      status: 'consumed',
      consumptionCount: 1,
      lastConsumer: { agentId: runner.id, name: runner.name },
    }),
  });
  const draft: ArtifactComment = {
    id: 'comment-window',
    sessionId: fx.s2.id,
    artifactId: plan.id,
    revision: 1,
    anchor: { kind: 'part', index: 0, title: PART_TITLES[0] ?? '' },
    body: 'Check the retry window',
    status: 'draft',
    sentTurnId: null,
    createdAt: AT,
    updatedAt: AT,
  };
  return openWorldOf({
    fx,
    plan,
    artifact: aStoredPlan({}, plan),
    state: {
      artifactComments: { [fx.s2.id]: [draft] },
      sessionPhaseRuns: {
        ...fx.state.sessionPhaseRuns,
        [fx.s2.id]: hasRunner ? [fx.a2, runner, ...children] : [fx.a2],
      },
    },
  });
};

const unwrittenWorldOf = ({ fx }: FxParams): CaseWorld =>
  worldOf({
    state: {
      sessionPhaseRuns: {
        ...fx.state.sessionPhaseRuns,
        [fx.s2.id]: [
          fx.a2,
          anAgent({
            sessionId: fx.s2.id,
            kind: 'report',
            name: 'Payout runbook',
            status: 'failed',
          }),
        ],
      },
    },
  });

const replyWorldOf = ({ fx }: FxParams): CaseWorld =>
  worldOf({
    state: {
      transcripts: {
        [fx.a2.id]: [
          {
            kind: 'assistant_text',
            runId: brandId<ProviderRunId>({ value: 'run-reply' }),
            at: AT,
            delta: 'The guard runs before the transaction opens.',
          },
        ],
      },
    },
  });

export const documentWorld: WorldBuilder = ({ fx, evalCase, commandId }) => {
  switch (commandId) {
    case 'artifact.open':
      return evalCase.id !== 'para-artifact.open-en'
        ? reportWorldOf({ fx, status: 'active' })
        : openWorldOf({
            fx,
            artifact: reportOf({
              id: 'report-payout',
              sessionId: fx.s5.id,
              agentId: fx.a2.id,
              title: 'Payout runbook',
            }),
          });
    case 'artifact.edit':
    case 'artifact.regenerate':
    case 'artifact.delete':
    case 'artifact.saveSource':
    case 'artifact.copySource':
    case 'artifact.openInBrowser':
    case 'artifact.showInFinder':
      return reportWorldOf({ fx, status: 'active' });
    case 'artifact.deletePermanently':
      return reportWorldOf({ fx, status: 'discarded' });
    case 'artifact.newVariant':
      return openWorldOf({
        fx,
        artifact: wireframeOf({
          id: 'wireframe-retries',
          sessionId: fx.s2.id,
          agentId: fx.a2.id,
          title: 'Webhook retry queue',
        }),
      });
    case 'artifact.openAgent':
    case 'artifact.runPlan':
    case 'planComments.discard':
      return planWorldOf({ fx, hasRunner: false });
    case 'planPart.agent':
      return planWorldOf({ fx, hasRunner: true });
    case 'artifact.retry':
      return unwrittenWorldOf({ fx });
    case 'message.quote':
      return replyWorldOf({ fx });
    default:
      return null;
  }
};
