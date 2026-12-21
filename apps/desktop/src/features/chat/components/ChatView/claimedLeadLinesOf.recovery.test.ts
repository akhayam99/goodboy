// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { AutoDelegation } from '@goodboy/db';
import { brandId, type IsoDateTime, type ProviderRunId } from '@goodboy/types';
import type { TranscriptInsertion } from '../../../../shared/types/transcriptInsertion';
import type { TranscriptRow } from '../../utils/cluster-operations';
import { isRecoveryLeadLine } from '../../../auto/chat/isRecoveryLeadLine';
import { aDelegation, aView } from '../../../auto/testing/autoViewFixtures';
import { claimedLeadLinesOf } from './claimedLeadLinesOf';

const SECOND = 1_000;
const T0 = Date.UTC(2026, 11, 21, 10, 0, 0);

const at = (seconds: number): IsoDateTime =>
  brandId<IsoDateTime>({ value: new Date(T0 + seconds * SECOND).toISOString() });

const user = (seconds: number): TranscriptRow => ({
  kind: 'item',
  key: 'u1',
  item: { kind: 'user_text', key: 'u1', text: 'Fix the retries in ledger-core', at: at(seconds) },
});

const delivery = (key: string, seconds: number): TranscriptRow => ({
  kind: 'item',
  key,
  item: {
    kind: 'auto_delivery',
    key,
    runId: brandId<ProviderRunId>({ value: 'run-1' }),
    text: 'results',
    at: at(seconds),
  },
});

const lead = (key: string, text: string): TranscriptRow => ({
  kind: 'item',
  key,
  item: { kind: 'assistant_text', key, text },
});

type DebuggerParams = {
  readonly key: string;
  readonly settledAtSeconds: number | null;
  readonly createdAtSeconds: number;
  readonly reason?: string | null;
  readonly outcome?: AutoDelegation['outcome'];
};

const debuggerOf = ({
  key,
  settledAtSeconds,
  createdAtSeconds,
  reason = null,
  outcome = null,
}: DebuggerParams): AutoDelegation => ({
  ...aDelegation({
    key,
    role: 'debugger',
    state: settledAtSeconds === null ? 'running' : 'settled',
    outcome,
  }),
  reason,
  createdAt: T0 + createdAtSeconds * SECOND,
  settledAt: settledAtSeconds === null ? null : T0 + settledAtSeconds * SECOND,
});

const cardOf = ({ delegations }: { readonly delegations: ReadonlyArray<AutoDelegation> }) => {
  const view = aView({ phase: 'waiting', delegations: [...delegations] });
  const insertion: TranscriptInsertion = {
    key: 'turn-1',
    beforeMs: T0 + 1 * SECOND,
    claimsRecovery: (params) => isRecoveryLeadLine({ view, ...params }),
    node: 'card',
  };
  return insertion;
};

const rowsOf = ({ text }: { readonly text: string }): ReadonlyArray<TranscriptRow> => [
  user(0),
  lead('a1', 'I am sending the debugger to ledger-core.'),
  delivery('d1', 20),
  lead('a2', text),
];

const FAILED = {
  key: 'first',
  createdAtSeconds: 2,
  settledAtSeconds: 10,
  reason: 'model_not_available',
  outcome: 'failed' as const,
};

const NEXT = { key: 'second', createdAtSeconds: 30, settledAtSeconds: null };

describe('an infrastructure recovery line of the Lead', () => {
  it('folds into the agents card even as the last line of the window', () => {
    const claims = claimedLeadLinesOf({
      rows: rowsOf({
        text: 'Its model was refused, so a fresh debugger starts on another provider.',
      }),
      insertions: [cardOf({ delegations: [debuggerOf(FAILED), debuggerOf(NEXT)] })],
    });

    expect([...claims.claimedKeys]).toEqual(['a2']);
    expect(claims.linesByInsertion.get('turn-1')?.map((line) => line.key)).toEqual(['a2']);
  });

  it('keeps a line that asks a question in the chat', () => {
    const claims = claimedLeadLinesOf({
      rows: rowsOf({ text: 'Its model was refused. Should I try another provider?' }),
      insertions: [cardOf({ delegations: [debuggerOf(FAILED), debuggerOf(NEXT)] })],
    });

    expect(claims.claimedKeys.size).toBe(0);
  });

  it('keeps a line when no delegation starts after it', () => {
    const claims = claimedLeadLinesOf({
      rows: rowsOf({ text: 'Its model was refused and nothing else can run it.' }),
      insertions: [cardOf({ delegations: [debuggerOf(FAILED)] })],
    });

    expect(claims.claimedKeys.size).toBe(0);
  });

  it('keeps a line after a failure that is not infrastructure', () => {
    const claims = claimedLeadLinesOf({
      rows: rowsOf({ text: 'The test still fails, so the same agent goes on.' }),
      insertions: [
        cardOf({
          delegations: [debuggerOf({ ...FAILED, reason: null }), debuggerOf(NEXT)],
        }),
      ],
    });

    expect(claims.claimedKeys.size).toBe(0);
  });

  it('folds a line in another language by the same rule', () => {
    const claims = claimedLeadLinesOf({
      rows: rowsOf({ text: 'Il modello non era disponibile, ne avvio uno nuovo.' }),
      insertions: [cardOf({ delegations: [debuggerOf(FAILED), debuggerOf(NEXT)] })],
    });

    expect([...claims.claimedKeys]).toEqual(['a2']);
  });

  it('keeps a folded recovery line folded after a rerender marks it shown', () => {
    const insertions = [cardOf({ delegations: [debuggerOf(FAILED), debuggerOf(NEXT)] })];
    const rows = rowsOf({ text: 'Its model was refused, so a fresh debugger starts elsewhere.' });

    const claims = claimedLeadLinesOf({ rows, insertions, shownKeys: new Set(['a1', 'a2']) });

    expect([...claims.claimedKeys]).toEqual(['a2']);
  });

  it('does not fold a shown line while its replacement has not arrived', () => {
    const rows = rowsOf({ text: 'Its model was refused, so a fresh debugger starts elsewhere.' });
    const shownKeys = new Set(['a1', 'a2']);

    const early = claimedLeadLinesOf({
      rows,
      insertions: [cardOf({ delegations: [debuggerOf(FAILED)] })],
      shownKeys,
    });
    const late = claimedLeadLinesOf({
      rows,
      insertions: [cardOf({ delegations: [debuggerOf(FAILED), debuggerOf(NEXT)] })],
      shownKeys,
    });

    expect(early.claimedKeys.size).toBe(0);
    expect([...late.claimedKeys]).toEqual(['a2']);
  });
});
