// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  brandId,
  type IsoDateTime,
  type ProviderId,
  type ProviderRunId,
  type TurnEvent,
} from '@goodboy/types';
import { keysSentTo } from './keysSentTo';

const at = brandId<IsoDateTime>({ value: '2026-12-01T10:00:00.000Z' });
const FIRST = ['ghp', 'abcdefghijklmnopqrstuvwxyz012345'].join('_');
const SECOND = ['glpat', 'abcdEFGH1234ijklMNOP'].join('-');

type TurnParams = Readonly<{
  run: number;
  provider: ProviderId;
  model?: string;
  text: string;
  outboxId?: string;
}>;

const turnOf = ({
  run,
  provider,
  model = 'model-1',
  text,
  outboxId,
}: TurnParams): ReadonlyArray<TurnEvent> => [
  {
    kind: 'user_text',
    runId: brandId<ProviderRunId>({ value: `run-${run}` }),
    text,
    provider,
    model,
    ...(outboxId !== undefined && { deliveredBy: 'auto' as const, outboxIds: [outboxId] }),
    at,
  },
];

const typed = ({ outboxId, text }: Readonly<{ outboxId: string; text: string }>): TurnEvent => ({
  kind: 'operator_text',
  runId: brandId<ProviderRunId>({ value: `operator-${outboxId}` }),
  text,
  outboxId,
  at,
});

describe('keysSentTo', () => {
  it('holds only what this provider was sent', () => {
    const events = [
      ...turnOf({ run: 1, provider: 'anthropic', text: `push with ${FIRST}` }),
      ...turnOf({ run: 2, provider: 'codex', text: `pull with ${SECOND}` }),
    ];
    expect([...keysSentTo({ events, provider: 'anthropic', model: 'model-1' })]).toEqual([FIRST]);
    expect([...keysSentTo({ events, provider: 'codex', model: 'model-1' })]).toEqual([SECOND]);
  });

  it('tells two added agents apart, though they share one provider id', () => {
    const events = turnOf({
      run: 1,
      provider: 'acp',
      model: 'harborline-agent',
      text: `push with ${FIRST}`,
    });
    expect(keysSentTo({ events, provider: 'acp', model: 'harborline-agent' }).size).toBe(1);
    expect(keysSentTo({ events, provider: 'acp', model: 'northwind-agent' }).size).toBe(0);
  });

  it('counts only the words the person typed once a Lead has moved', () => {
    const events = [
      typed({ outboxId: 'row-1', text: `push with ${FIRST}` }),
      ...turnOf({ run: 1, provider: 'codex', text: `GOAL: ${FIRST}`, outboxId: 'row-1' }),
      typed({ outboxId: 'row-2', text: `pull with ${SECOND}` }),
      ...turnOf({
        run: 2,
        provider: 'anthropic',
        text: `GOAL: ${FIRST}\npull with ${SECOND}`,
        outboxId: 'row-2',
      }),
    ];
    expect([...keysSentTo({ events, provider: 'anthropic', model: 'model-1' })]).toEqual([SECOND]);
    expect([...keysSentTo({ events, provider: 'codex', model: 'model-1' })]).toEqual([FIRST]);
  });
});
