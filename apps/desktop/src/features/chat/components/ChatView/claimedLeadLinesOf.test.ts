// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type IsoDateTime } from '@goodboy/types';
import type { TranscriptInsertion } from '../../../../shared/types/transcriptInsertion';
import type { TranscriptRow } from '../../utils/cluster-operations';
import { isFoldableLeadText } from '../../../auto/chat/isFoldableLeadText';
import { claimedLeadLinesOf } from './claimedLeadLinesOf';

const SECOND = 1_000;
const T0 = Date.UTC(2026, 10, 5, 10, 0, 0);

const at = (seconds: number): IsoDateTime =>
  brandId<IsoDateTime>({ value: new Date(T0 + seconds * SECOND).toISOString() });

const user = (key: string, seconds: number): TranscriptRow => ({
  kind: 'item',
  key,
  item: { kind: 'user_text', key, text: 'goal', at: at(seconds) },
});

const lead = (key: string, text: string): TranscriptRow => ({
  kind: 'item',
  key,
  item: { kind: 'assistant_text', key, text },
});

const isShort = ({ text }: { readonly text: string }): boolean =>
  text.length < 40 && !text.includes('?');

const card = (key: string, seconds: number | null): TranscriptInsertion => ({
  key,
  beforeMs: seconds === null ? null : T0 + seconds * SECOND,
  claimsLead: isShort,
  node: key,
});

describe('claimedLeadLinesOf', () => {
  it('folds the short messages of a turn and keeps the last one outside', () => {
    const claims = claimedLeadLinesOf({
      rows: [
        user('u1', 0),
        lead('a1', 'Starting the rebase.'),
        lead('a2', 'Tests are green on ledger-core.'),
        lead('a3', 'All done, the branch is ready.'),
      ],
      insertions: [card('turn-1', 10)],
    });

    expect([...claims.claimedKeys]).toEqual(['a1', 'a2']);
    expect(claims.linesByInsertion.get('turn-1')?.map((line) => line.text)).toEqual([
      'Starting the rebase.',
      'Tests are green on ledger-core.',
    ]);
  });

  it('keeps a long message and any question in the chat', () => {
    const claims = claimedLeadLinesOf({
      rows: [
        user('u1', 0),
        lead('a1', 'Which of the two payments-api branches should I rebase onto?'),
        lead('a2', 'x'.repeat(60)),
        lead('a3', 'Rebasing now.'),
        lead('a4', 'Done.'),
      ],
      insertions: [card('turn-1', 10)],
    });

    expect([...claims.claimedKeys]).toEqual(['a3']);
  });

  it('never folds the only message of a turn', () => {
    const claims = claimedLeadLinesOf({
      rows: [user('u1', 0), lead('a1', 'Starting.')],
      insertions: [card('turn-1', 10)],
    });

    expect(claims.claimedKeys.size).toBe(0);
  });

  it('gives each turn its own lines and leaves a turn with no card alone', () => {
    const claims = claimedLeadLinesOf({
      rows: [
        user('u1', 0),
        lead('a1', 'First step.'),
        lead('a2', 'First turn done.'),
        user('u2', 100),
        lead('b1', 'Second step.'),
        lead('b2', 'Second turn done.'),
        user('u3', 200),
        lead('c1', 'Plain answer.'),
        lead('c2', 'Another plain answer.'),
      ],
      insertions: [card('turn-1', 10), card('turn-2', 110)],
    });

    expect([...claims.claimedKeys]).toEqual(['a1', 'b1']);
    expect(claims.linesByInsertion.get('turn-1')?.length).toBe(1);
    expect(claims.linesByInsertion.get('turn-2')?.length).toBe(1);
  });

  it('claims nothing when no card asks for lead lines', () => {
    const claims = claimedLeadLinesOf({
      rows: [user('u1', 0), lead('a1', 'Step.'), lead('a2', 'Done.')],
      insertions: [{ key: 'plain', beforeMs: T0 + 10 * SECOND, node: 'plain' }],
    });

    expect(claims.claimedKeys.size).toBe(0);
  });

  it('gives an open card at the end the lines of the last turn', () => {
    const claims = claimedLeadLinesOf({
      rows: [user('u1', 0), lead('a1', 'Step.'), lead('a2', 'Next.')],
      insertions: [card('open', null)],
    });

    expect([...claims.claimedKeys]).toEqual(['a1']);
  });

  it('never folds a reply that was already shown on its own when a newer one arrives', () => {
    const rows = [
      user('u1', 0),
      lead('a1', 'Starting the rebase.'),
      lead('a2', 'Tests are green on ledger-core.'),
      lead('a3', 'The rebase landed on payments-api.'),
    ];

    const claims = claimedLeadLinesOf({
      rows,
      insertions: [card('turn-1', 10)],
      shownKeys: new Set(['a2']),
    });

    expect([...claims.claimedKeys]).toEqual(['a1']);
  });

  it('keeps a reply that asks the user to act, even when it is short and not the last', () => {
    const claims = claimedLeadLinesOf({
      rows: [
        user('u1', 0),
        lead('a1', 'The push was denied, please run it yourself.'),
        lead('a2', 'Waiting.'),
        lead('a3', 'Done waiting.'),
      ],
      insertions: [{ ...card('turn-1', 10), claimsLead: isFoldableLeadText }],
    });

    expect([...claims.claimedKeys]).toEqual(['a2']);
  });
});
