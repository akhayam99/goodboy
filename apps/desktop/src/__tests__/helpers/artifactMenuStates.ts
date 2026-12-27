import { brandId } from '@goodboy/types';
import type {
  AgentId,
  ArtifactId,
  ArtifactStatus,
  IsoDateTime,
  PlanWithCount,
  ReportArtifact,
  SessionId,
  WireframeArtifact,
} from '@goodboy/types';
import { NOT_REVISING } from '../../features/plans/planRevising';
import type { ArtifactGeneration } from '../../features/artifacts/artifactCollection';
import type { ArtifactFacts } from '../../features/actions/kinds/artifact';

export const SESSION = brandId<SessionId>({ value: 'session-harborline' });
export const AGENT = brandId<AgentId>({ value: 'agent-planner' });
export const ARTIFACT = brandId<ArtifactId>({ value: 'artifact-payout' });
export const NOW = brandId<IsoDateTime>({ value: '2026-09-14T16:40:00.000Z' });

export const plan = ({
  status,
  consumptionCount = 0,
}: {
  readonly status: ArtifactStatus;
  readonly consumptionCount?: number;
}): PlanWithCount => ({
  id: ARTIFACT,
  sessionId: SESSION,
  agentId: AGENT,
  title: 'Speed up the payout export',
  bodyMd: '## Goal',
  status,
  createdAt: NOW,
  updatedAt: NOW,
  consumptionCount,
  ...(consumptionCount > 0 && {
    lastConsumer: {
      agentId: brandId<AgentId>({ value: 'agent-implementer' }),
      name: 'Implementer 3',
    },
  }),
});

export const report = ({ status }: { readonly status: ArtifactStatus }): ReportArtifact => ({
  id: ARTIFACT,
  sessionId: SESSION,
  agentId: AGENT,
  workflowRunId: null,
  kind: 'report',
  schemaVersion: 1,
  title: 'Q3 reconciliation drift',
  sourceFormat: 'markdown',
  sourceText: '# Q3 reconciliation drift',
  metadata: { reportType: 'session-summary' },
  status,
  revision: 1,
  sourceTurnId: null,
  createdAt: NOW,
  updatedAt: NOW,
  openedAt: null,
});

export const wireframe = ({ status }: { readonly status: ArtifactStatus }): WireframeArtifact => ({
  ...report({ status }),
  kind: 'wireframe',
  title: 'Acme refund approval flow',
  sourceFormat: 'json',
  sourceText: '{}',
  metadata: { fidelity: 'low', designProfile: {} },
});

export const base: Omit<
  ArtifactFacts,
  'kind' | 'title' | 'plan' | 'stored' | 'planStatus' | 'status'
> = {
  sessionId: SESSION,
  workspaceSlug: 'harborline',
  isPlanRunning: false,
  planRevising: NOT_REVISING,
  planDrafts: [],
  plannerQuestionCount: 0,
  isPlanHeldByAuto: false,
  generation: null,
  ports: {},
};

export const planFacts = ({
  status,
  isPlanRunning = false,
  consumptionCount = 0,
}: {
  readonly status: ArtifactStatus;
  readonly isPlanRunning?: boolean;
  readonly consumptionCount?: number;
}): ArtifactFacts => ({
  ...base,
  kind: 'plan',
  title: 'Speed up the payout export',
  plan: plan({ status, consumptionCount }),
  stored: null,
  planStatus: status,
  status,
  isPlanRunning,
});

export const reportFacts = ({ status }: { readonly status: ArtifactStatus }): ArtifactFacts => ({
  ...base,
  kind: 'report',
  title: 'Q3 reconciliation drift',
  plan: null,
  stored: report({ status }),
  planStatus: null,
  status,
});

export const wireframeFacts = ({ status }: { readonly status: ArtifactStatus }): ArtifactFacts => ({
  ...base,
  kind: 'wireframe',
  title: 'Acme refund approval flow',
  plan: null,
  stored: wireframe({ status }),
  planStatus: null,
  status,
});

export const generationFacts = ({
  state,
  canStop,
}: {
  readonly state: ArtifactGeneration['state'];
  readonly canStop: boolean;
}): ArtifactFacts => ({
  ...base,
  kind: 'report',
  title: 'Session summary',
  plan: null,
  stored: null,
  planStatus: null,
  status: null,
  generation: {
    agentId: AGENT,
    kind: 'report',
    title: 'Session summary',
    state,
    startedAt: NOW,
    isTurnRunning: state === 'generating',
    scouts: [],
    canStop,
  },
});

export const DELETE = 'artifact.delete inline';
export const FOR_GOOD = 'artifact.deletePermanently inline';

export const ARTIFACT_STATES: ReadonlyArray<{
  readonly name: string;
  readonly facts: ArtifactFacts;
  readonly expected: ReadonlyArray<string>;
}> = [
  {
    name: 'plan ready to run',
    facts: planFacts({ status: 'active' }),
    expected: [
      'artifact.runPlan primary',
      'artifact.open menu',
      'artifact.openAgent menu',
      'artifact.edit secondary',
      'artifact.openInBrowser menu',
      'artifact.copySource menu',
      'artifact.saveSource menu',
      'artifact.showInFinder menu',
      'artifact.delete inline',
    ],
  },
  {
    name: 'plan running',
    facts: planFacts({ status: 'consumed', isPlanRunning: true, consumptionCount: 1 }),
    expected: [
      'artifact.open menu',
      'artifact.openAgent menu',
      'artifact.openInBrowser menu',
      'artifact.copySource menu',
      'artifact.saveSource menu',
      'artifact.showInFinder menu',
      'artifact.delete inline',
    ],
  },
  {
    name: 'plan that ran',
    facts: planFacts({ status: 'consumed', consumptionCount: 1 }),
    expected: [
      'artifact.runAgain secondary',
      'artifact.open menu',
      'artifact.openAgent menu',
      'artifact.openInBrowser menu',
      'artifact.copySource menu',
      'artifact.saveSource menu',
      'artifact.showInFinder menu',
      'artifact.delete inline',
    ],
  },
  {
    name: 'plan replaced by a newer one',
    facts: planFacts({ status: 'superseded' }),
    expected: [
      'artifact.runAgain secondary',
      'artifact.open menu',
      'artifact.openAgent menu',
      'artifact.openInBrowser menu',
      'artifact.copySource menu',
      'artifact.saveSource menu',
      'artifact.showInFinder menu',
      'artifact.delete inline',
    ],
  },
  {
    name: 'plan deleted',
    facts: planFacts({ status: 'discarded' }),
    expected: [
      'artifact.restore secondary',
      'artifact.open menu',
      'artifact.openAgent menu',
      'artifact.openInBrowser menu',
      'artifact.copySource menu',
      'artifact.saveSource menu',
      'artifact.showInFinder menu',
      'artifact.deletePermanently inline',
    ],
  },
  {
    name: 'report',
    facts: reportFacts({ status: 'active' }),
    expected: [
      'artifact.regenerate menu',
      'artifact.open menu',
      'artifact.edit secondary',
      'artifact.openInBrowser menu',
      'artifact.copySource menu',
      'artifact.saveSource menu',
      'artifact.showInFinder menu',
      'artifact.delete inline',
    ],
  },
  {
    name: 'report replaced',
    facts: reportFacts({ status: 'superseded' }),
    expected: [
      'artifact.regenerate menu',
      'artifact.open menu',
      'artifact.edit secondary',
      'artifact.openInBrowser menu',
      'artifact.copySource menu',
      'artifact.saveSource menu',
      'artifact.showInFinder menu',
      'artifact.delete inline',
    ],
  },
  {
    name: 'report deleted',
    facts: reportFacts({ status: 'discarded' }),
    expected: [
      'artifact.restore secondary',
      'artifact.open menu',
      'artifact.openInBrowser menu',
      'artifact.copySource menu',
      'artifact.saveSource menu',
      'artifact.showInFinder menu',
      'artifact.deletePermanently inline',
    ],
  },
  {
    name: 'wireframe',
    facts: wireframeFacts({ status: 'active' }),
    expected: [
      'artifact.newVariant menu',
      'artifact.open menu',
      'artifact.openInBrowser secondary',
      'artifact.copySource menu',
      'artifact.saveSource menu',
      'artifact.showInFinder menu',
      'artifact.delete inline',
    ],
  },
  {
    name: 'wireframe deleted',
    facts: wireframeFacts({ status: 'discarded' }),
    expected: [
      'artifact.restore secondary',
      'artifact.open menu',
      'artifact.openInBrowser secondary',
      'artifact.copySource menu',
      'artifact.saveSource menu',
      'artifact.showInFinder menu',
      'artifact.deletePermanently inline',
    ],
  },
  {
    name: 'generating, can stop',
    facts: generationFacts({ state: 'generating', canStop: true }),
    expected: ['artifact.openAgent menu', 'artifact.stop secondary'],
  },
  {
    name: 'generation waiting on you',
    facts: generationFacts({ state: 'waiting', canStop: false }),
    expected: ['artifact.openAgent menu'],
  },
  {
    name: 'generation that produced nothing',
    facts: generationFacts({ state: 'unproduced', canStop: false }),
    expected: ['artifact.retry secondary', 'artifact.openAgent menu'],
  },
];
