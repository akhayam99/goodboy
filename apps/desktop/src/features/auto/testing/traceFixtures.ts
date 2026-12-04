import { EMPTY_USER_FACTS } from '@goodboy/core/auto';
import type { AutoArtifactLedgerRow, AutoDelegation, AutoOutboxRow } from '@goodboy/db';
import type { AutoDelegationId, AutoOutboxId } from '@goodboy/types';
import { brandId } from '@goodboy/types';
import { FIXTURE_TREE, aDelegation, aPlanRow } from './autoViewFixtures';

type Params = {
  readonly key: string;
  readonly step: string;
  readonly role?: string;
  readonly state?: AutoDelegation['state'];
  readonly outcome?: AutoDelegation['outcome'];
  readonly at?: number;
  readonly settledAt?: number | null;
  readonly said?: string;
  readonly notes?: ReadonlyArray<string>;
  readonly needs?: string;
  readonly verdict?: 'ok' | 'not_ok' | 'blocked';
  readonly planRevision?: number;
  readonly planChange?: string;
  readonly mount?: string;
  readonly retryOf?: string;
};

export const aStep = ({
  key,
  step,
  role = 'implementer',
  state = 'settled',
  outcome,
  at = 1_000,
  settledAt,
  said,
  notes = [],
  needs = '',
  verdict = 'ok',
  planRevision,
  planChange,
  mount = 'payments-api',
  retryOf,
}: Params): AutoDelegation => {
  const base = aDelegation({
    key,
    role,
    state,
    outcome: outcome ?? (state === 'settled' ? 'completed' : null),
    settledAt: settledAt ?? (state === 'settled' ? at + 500 : null),
    result:
      state === 'settled'
        ? {
            outcome: 'completed',
            declared: {
              summary: said ?? `done ${key}`,
              envelope: { verdict, said: said ?? `done ${key}`, needs, notes },
            },
            verified: { changedFiles: [] },
          }
        : null,
  });
  return {
    ...base,
    createdAt: at,
    retryOf: retryOf === undefined ? null : brandId<AutoDelegationId>({ value: retryOf }),
    request: {
      ...base.request,
      step,
      ...(planRevision === undefined ? {} : { planRevision }),
      ...(planChange === undefined ? {} : { planChange }),
    },
    target: { mountName: mount },
  };
};

type PlanParams = {
  readonly revision: number;
  readonly steps: ReadonlyArray<Readonly<{ id: string; title: string }>>;
  readonly createdAt?: number;
};

export const aLeadPlanRow = ({
  revision,
  steps,
  createdAt = 0,
}: PlanParams): AutoArtifactLedgerRow => {
  const base = aPlanRow({ revision });
  return {
    ...base,
    artifact: {
      ...base.artifact,
      ownerDelegationId: brandId<AutoDelegationId>({ value: 'lead-plan-artifact-plan' }),
      createdAt,
    },
    sourceText: [
      '## Approach',
      '',
      'Steps in order.',
      '',
      '## Steps',
      '',
      ...steps.map((step) => `- ${step.id} ${step.title}: do ${step.title}`),
    ].join('\n'),
  };
};

type UserRowParams = {
  readonly id: string;
  readonly createdAt: number;
  readonly state?: AutoOutboxRow['state'];
  readonly generation?: number;
  readonly origin?: string;
};

export const userRowOf = ({
  id,
  createdAt,
  state = 'accepted',
  generation = 1,
  origin = 'operator',
}: UserRowParams): AutoOutboxRow => {
  const payload = {
    kind: 'user',
    text: `ask ${id}`,
    facts: EMPTY_USER_FACTS,
    origin,
    userText: `ask ${id}`,
    delivery: { text: `ask ${id}`, rowIds: [id], turn: 1 },
  };
  return {
    id: brandId<AutoOutboxId>({ value: id }),
    treeId: FIXTURE_TREE,
    generation,
    kind: 'user',
    joinKey: `user:${id}`,
    payload,
    payloadJson: JSON.stringify(payload),
    state,
    claimedBy: null,
    claimExpiresAt: null,
    acceptedRunId: null,
    droppedReason: null,
    createdAt,
  };
};
