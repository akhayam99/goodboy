import { describe, expect, it } from 'vitest';
import type { PrComment } from '@goodboy/types';
import type { CommentRunHead } from '../resolve/commentRunHeadsOf';
import { commentRunOriginLineOf } from './commentRunOriginLineOf';

type HeadParams = {
  readonly threadId: string;
  readonly isResolved?: boolean;
  readonly isNote?: boolean;
};

const headOf = ({ threadId, isResolved = false, isNote = false }: HeadParams): CommentRunHead => ({
  threadId,
  isNote,
  head: {
    id: `comment-${threadId}`,
    threadId,
    author: 'northwind-bot',
    authorAvatarUrl: null,
    body: 'A domain exposes its public names from `index.ts` only.',
    createdAt: '2026-12-07T09:00:00.000Z',
    url: 'https://github.com/acme/ledger-core/pull/12',
    source: 'review',
    path: 'src/domains/currency/index.ts',
    line: 1,
    resolved: isResolved,
  } satisfies PrComment,
});

describe('commentRunOriginLineOf words the origin line of a run from comments', () => {
  it('names the author, the file and line and Open for one host comment, the full path in the title', () => {
    const line = commentRunOriginLineOf({ heads: [headOf({ threadId: 'PRRT_ledger_core_1' })] });

    expect(line).toMatchObject({
      who: 'northwind-bot',
      place: 'index.ts:1',
      state: 'Open',
      isResolved: false,
      title: 'From comment src/domains/currency/index.ts:1',
      label: 'Review comment from northwind-bot on index.ts:1, open. Show comment',
      threadId: 'PRRT_ledger_core_1',
    });
  });

  it('reads Resolved once the host says so', () => {
    const line = commentRunOriginLineOf({
      heads: [headOf({ threadId: 'PRRT_ledger_core_1', isResolved: true })],
    });

    expect(line?.state).toBe('Resolved');
    expect(line?.isResolved).toBe(true);
  });

  it('reads 3 comments and 2 open, and opens on the first open one', () => {
    const line = commentRunOriginLineOf({
      heads: [
        headOf({ threadId: 'PRRT_ledger_core_1', isResolved: true }),
        headOf({ threadId: 'PRRT_ledger_core_2' }),
        headOf({ threadId: 'PRRT_ledger_core_3' }),
      ],
    });

    expect(line).toMatchObject({
      who: '3 comments',
      place: null,
      state: '2 open',
      label: '3 review comments, 2 open. Show comments',
      threadId: 'PRRT_ledger_core_2',
    });
  });

  it('reads Your note for a local note', () => {
    const line = commentRunOriginLineOf({
      heads: [headOf({ threadId: 'note:acme-rounding', isNote: true })],
    });

    expect(line?.who).toBe('Your note');
    expect(line?.label).toBe('Your note on index.ts:1, open. Show note');
  });

  it('draws nothing for a run with no comment, and words a comment that is not loaded', () => {
    expect(commentRunOriginLineOf({ heads: [] })).toBeNull();
    const line = commentRunOriginLineOf({
      heads: [{ threadId: 'PRRT_ledger_core_9', isNote: false, head: null }],
    });

    expect(line).toMatchObject({ who: 'Review comment', place: null, state: 'Open' });
  });
});
