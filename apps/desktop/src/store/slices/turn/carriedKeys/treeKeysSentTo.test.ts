// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  brandId,
  type AutoAttemptId,
  type AutoDelegationId,
  type IsoDateTime,
  type ProviderId,
  type ProviderRunId,
  type TurnEvent,
} from '@goodboy/types';
import type { HandedBy } from './handedTextsOf';
import { treeKeysSentTo } from './treeKeysSentTo';

const at = brandId<IsoDateTime>({ value: '2026-12-01T10:00:00.000Z' });
const KEY = ['ghp', 'abcdefghijklmnopqrstuvwxyz012345'].join('_');
const BEGIN = ['-----BEGIN', 'PRIVATE KEY-----'].join(' ');
const END = ['-----END', 'PRIVATE KEY-----'].join(' ');

type TurnParams = Readonly<{
  run: string;
  provider: ProviderId;
  text?: string;
  reply?: string;
  isTyped?: boolean;
}>;

const turnOf = ({
  run,
  provider,
  text = 'go on',
  reply = 'ok',
  isTyped = false,
}: TurnParams): ReadonlyArray<TurnEvent> => {
  const runId = brandId<ProviderRunId>({ value: run });
  return [
    {
      kind: 'user_text',
      runId,
      text,
      provider,
      model: 'model-1',
      deliveryId: `attempt-${run}`,
      ...(!isTyped && { deliveredBy: 'auto' as const }),
      at,
    },
    { kind: 'assistant_text', runId, delta: reply, at },
  ];
};

const handedBy = (patch: Partial<HandedBy>): HandedBy => ({
  request: {},
  retryOf: null,
  spawnedByRunId: null,
  firstAttemptId: brandId<AutoAttemptId>({ value: 'attempt-child' }),
  ...patch,
});

type TreeParams = Readonly<{
  lead: ReadonlyArray<TurnEvent>;
  children?: ReadonlyArray<ReadonlyArray<TurnEvent>>;
  delegations?: ReadonlyArray<HandedBy>;
}>;

const codexHas = ({ lead, children = [], delegations = [] }: TreeParams): ReadonlyArray<string> => [
  ...treeKeysSentTo({ lead, children, delegations, provider: 'codex', model: 'model-1' }),
];

const claudeLead = turnOf({ run: 'lead-1', provider: 'anthropic', text: `GOAL: ${KEY}` });
const movedLead = [...claudeLead, ...turnOf({ run: 'lead-2', provider: 'codex' })];
const child = turnOf({ run: 'child', provider: 'codex', text: `Task: ${KEY}` });

describe('treeKeysSentTo', () => {
  it('does not take a task for proof that its provider has the key', () => {
    expect(codexHas({ lead: claudeLead, children: [child] })).toEqual([]);
    expect(codexHas({ lead: movedLead, children: [child] })).toEqual([]);
  });

  it('knows a key in a task that the Lead wrote on this same provider', () => {
    const request = { task: `push with ${KEY}` };
    const spawnedByRunId = 'lead-2';
    expect(
      codexHas({ lead: movedLead, delegations: [handedBy({ request, spawnedByRunId })] }),
    ).toEqual([KEY]);
    expect(
      codexHas({ lead: movedLead, delegations: [handedBy({ request, spawnedByRunId: 'lead-1' })] }),
    ).toEqual([]);
  });

  it('does not take an old task for new words when a moved Lead sends it again', () => {
    const first = handedBy({ request: { task: `push with ${KEY}` }, spawnedByRunId: 'lead-1' });
    const again = handedBy({
      request: { ...first.request, continueWith: { from: 'auto', text: 'try once more' } },
      spawnedByRunId: 'lead-2',
      retryOf: brandId<AutoDelegationId>({ value: 'delegation-1' }),
    });
    expect(codexHas({ lead: movedLead, children: [child], delegations: [first, again] })).toEqual(
      [],
    );
  });

  it('knows a key the person typed to the agent, and only for the provider that ran it', () => {
    const delegations = [
      handedBy({ request: { continueWith: { from: 'user', text: `use ${KEY}` } } }),
    ];
    expect(codexHas({ lead: claudeLead, children: [child], delegations })).toEqual([KEY]);
    const moved = turnOf({ run: 'child', provider: 'anthropic', text: `Task: ${KEY}` });
    expect(codexHas({ lead: claudeLead, children: [moved], delegations })).toEqual([]);
  });

  it('knows what a sibling on this provider said', () => {
    const sibling = turnOf({ run: 'sibling', provider: 'codex', reply: `it is ${KEY}` });
    expect(codexHas({ lead: claudeLead, children: [sibling] })).toEqual([KEY]);
  });

  it('hides a private key of a report, also cut or with other line breaks', () => {
    const body = ['MIIEvQIBADANBgkqh0123', 'kiG9w0BAQEFAASC4567'];
    const whole = [BEGIN, ...body, END];
    const scout = turnOf({
      run: 'scout',
      provider: 'anthropic',
      reply: `{"found":"${whole.join('\\n')}"}`,
    });
    for (const shown of [whole.join('\n'), [BEGIN, body[0]].join('\n')]) {
      const lead = turnOf({ run: 'lead-1', provider: 'codex', text: `REPORT\n${shown}` });
      expect(codexHas({ lead })).toHaveLength(1);
      expect(codexHas({ lead, children: [scout] })).toEqual([]);
    }
  });
});
