// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type IsoDateTime, type ProviderRunId } from '@goodboy/types';
import type { TranscriptItem } from '../../utils/transcript-items';
import { insertionQueueOf } from './insertionQueueOf';

const plan = {
  key: 'plan',
  beforeMs: 10,
  isAnnouncedIn: ({ text }: { readonly text: string }) => text.includes('RESULTS'),
  node: null,
};

type TextParams = {
  readonly text: string;
};

const deliveryOf = ({ text }: TextParams): TranscriptItem => ({
  kind: 'auto_delivery',
  key: text,
  runId: brandId<ProviderRunId>({ value: 'run-results' }),
  text,
  outboxIds: [],
  at: brandId<IsoDateTime>({ value: '2026-11-06T10:00:00.000Z' }),
});

const keys = (taken: ReadonlyArray<{ readonly key: string }>) => taken.map(({ key }) => key);

describe('insertionQueueOf', () => {
  it('lets the reply that announces an item pass, once, and seats it before what comes next', () => {
    const queue = insertionQueueOf({ insertions: [plan] });

    expect(keys(queue.take({ beforeMs: 20, item: deliveryOf({ text: 'RESULTS' }) }))).toEqual([]);
    expect(keys(queue.take({ beforeMs: 30, item: deliveryOf({ text: 'RESULTS' }) }))).toEqual([
      'plan',
    ]);
    expect(keys(queue.take({ beforeMs: null }))).toEqual([]);
  });

  it('seats it at once when the next turn does not announce it', () => {
    const queue = insertionQueueOf({ insertions: [plan] });

    expect(
      keys(queue.take({ beforeMs: 20, item: deliveryOf({ text: 'Approved plan v1.' }) })),
    ).toEqual(['plan']);
  });

  it('keeps an item that is not due, and one with no time for the end', () => {
    const queue = insertionQueueOf({
      insertions: [plan, { key: 'tail', beforeMs: null, node: null }],
    });

    expect(keys(queue.take({ beforeMs: 5 }))).toEqual([]);
    expect(keys(queue.take({ beforeMs: null }))).toEqual(['plan', 'tail']);
  });
});
