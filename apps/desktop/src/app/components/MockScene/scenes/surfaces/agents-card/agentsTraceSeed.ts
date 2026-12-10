import type { AutoArtifactLedgerRow, AutoDelegation } from '@goodboy/db';
import {
  brandId,
  type ArtifactId,
  type AutoDelegationId,
  type ProviderRunId,
} from '@goodboy/types';
import { aPlanRow } from '../../../../../../features/auto/testing/autoViewFixtures';
import type { AutoDeliveredResult } from '../../../../../../store/slices/auto-view/state';
import { AUTO_PLAN_ID } from '../../u24/autoSceneSeed';
import { agentsCardSceneOf, type AgentsCardScene } from './agentsCardSeed';
import type { AgentsCardCount, AgentsCardPhase } from './agentsCardTypes';

type ShapeParams = {
  readonly count: AgentsCardCount;
  readonly phase: AgentsCardPhase;
};

type StepParams = {
  readonly delegation: AutoDelegation;
  readonly index: number;
  readonly isOfPlan: boolean;
};

type EnvelopeParams = {
  readonly delegation: AutoDelegation;
  readonly said: string;
  readonly notes: ReadonlyArray<string>;
  readonly verdict?: 'ok' | 'not_ok';
  readonly needs?: string;
};

type PlanParams = {
  readonly steps: ReadonlyArray<Readonly<{ id: string; title: string }>>;
};

const FAILURE_SAID = 'The payments-api suite failed on two retry tests.';

const FAILURE_NEEDS = 'Fix the retry tests, then run the suite again.';

const NOTES: ReadonlyArray<string> = [
  'Totals round once, at the end. The helper lives in totals.ts.',
  'Six rounding tests added. They pass on the new helper.',
  'Checks are green on the new commit.',
  'The diff matches the plan, no findings.',
  'Sends are keyed by message id in notify-relay.',
  'A repeated send posts once. The retry path is covered.',
  'Retry notes now describe the single rounding step.',
  'The review found nothing to change.',
  'The unused helper and its two imports are gone.',
  'The payments-api suite passes.',
];

const withEnvelopeOf = ({
  delegation,
  said,
  notes,
  verdict = 'ok',
  needs = '',
}: EnvelopeParams): AutoDelegation => {
  const result = delegation.result;
  if (result === null || typeof result !== 'object') {
    return delegation;
  }
  const declared =
    'declared' in result && typeof result.declared === 'object' ? result.declared : {};
  return {
    ...delegation,
    result: {
      ...result,
      declared: { ...declared, envelope: { verdict, said, needs, notes } },
    },
  };
};

const stepOf = ({ delegation, index, isOfPlan }: StepParams): AutoDelegation => ({
  ...delegation,
  request: {
    ...delegation.request,
    step: String(index + 1),
    ...(isOfPlan ? { planRevision: 1 } : {}),
  },
});

const planRowOf = ({ steps }: PlanParams): AutoArtifactLedgerRow => {
  const base = aPlanRow({
    approvalState: 'approved',
    revision: 1,
    approvedRevision: 1,
    title: 'Round the ledger totals once',
  });
  return {
    ...base,
    artifact: {
      ...base.artifact,
      artifactId: AUTO_PLAN_ID,
      ownerDelegationId: brandId<AutoDelegationId>({ value: 'lead-plan-artifact-plan' }),
    },
    sourceText: [
      '## Approach',
      '',
      'Steps in order.',
      '',
      '## Steps',
      '',
      ...steps.map((step) => `- ${step.id} ${step.title}: ${step.title}`),
    ].join('\n'),
  };
};

export const agentsTraceSceneOf = ({ count, phase }: ShapeParams): AgentsCardScene => {
  const scene = agentsCardSceneOf({ count, phase });
  const isOfPlan = count === 1;
  const delegations = scene.view.delegations.map((delegation, index) => {
    const stamped = stepOf({ delegation, index, isOfPlan });
    if (delegation.outcome === 'failed') {
      return withEnvelopeOf({
        delegation: stamped,
        said: FAILURE_SAID,
        notes: [],
        verdict: 'not_ok',
        needs: FAILURE_NEEDS,
      });
    }
    const note = NOTES[index] ?? NOTES[0] ?? '';
    return withEnvelopeOf({ delegation: stamped, said: note, notes: [note] });
  });
  const artifacts = isOfPlan
    ? [
        planRowOf({
          steps: [
            { id: '1', title: 'Round ledger totals once, at the end' },
            { id: '2', title: 'Cover rounding in ledger-core tests' },
            { id: '3', title: 'Review the rounding diff' },
          ],
        }),
      ]
    : [];
  return { ...scene, view: { ...scene.view, delegations, artifacts } };
};

const OWNER_REPORT_ID = brandId<ArtifactId>({ value: 'mock-agents-trace-report' });
const OWNER_SAID =
  'Rounding happens in three places, all reached from packages/ledger-core/src/totals.ts. The charge path in packages/payments-api/src/charge.ts rounds again after the sum, which is the double rounding the ticket describes. I mapped each call site and the order they run in.';

export const agentsTraceOwnerSceneOf = (): AgentsCardScene => {
  const scene = agentsCardSceneOf({ count: 3, phase: 'running' });
  const [first, second] = scene.view.delegations;
  if (first === undefined || second === undefined) {
    return scene;
  }
  const scout = withEnvelopeOf({
    delegation: {
      ...stepOf({ delegation: first, index: 18, isOfPlan: true }),
      role: 'scout',
      request: {
        ...first.request,
        task: 'Map how ledger-core rounds totals',
        step: '19',
        planRevision: 1,
      },
    },
    said: OWNER_SAID,
    notes: [
      'Round once in totals.ts and drop the second rounding in charge.ts. Three call sites change.',
    ],
  });
  const implementer: AutoDelegation = {
    ...second,
    role: 'implementer',
    request: {
      ...second.request,
      task: 'Round ledger totals once, at the end',
      step: '20',
      planRevision: 1,
    },
  };
  const report: AutoArtifactLedgerRow = {
    ...aPlanRow({
      approvalState: 'approved',
      revision: 1,
      approvedRevision: 1,
      title: 'Rounding map',
    }),
    artifact: {
      ...aPlanRow().artifact,
      artifactId: OWNER_REPORT_ID,
      kind: 'report',
      ownerDelegationId: scout.id,
    },
    sourceText: 'The rounding runs in three places. Two are safe to merge into one step.',
  };
  const delivered: AutoDeliveredResult = {
    runId: brandId<ProviderRunId>({ value: 'mock-agents-trace-run-scout' }),
    delegationId: scout.id,
    childAgentId: scout.childAgentId,
    role: 'scout',
    provider: 'anthropic',
    model: 'claude-sonnet-5-5',
    outcome: 'completed',
    summary: OWNER_SAID,
    outcomeLine: null,
    artifacts: [
      { artifactId: OWNER_REPORT_ID, kind: 'report', title: 'Rounding map', revision: 1 },
    ],
  };
  return {
    ...scene,
    view: {
      ...scene.view,
      delegations: [scout, implementer],
      artifacts: [
        planRowOf({
          steps: [
            { id: '19', title: 'Map how ledger-core rounds totals' },
            { id: '20', title: 'Round ledger totals once, at the end' },
            { id: '21', title: 'Review the rounding diff' },
          ],
        }),
        report,
      ],
      deliveredResults: [delivered],
    },
  };
};
