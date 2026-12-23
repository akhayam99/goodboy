import { describe, expect, it } from 'vitest';
import type {
  DiffComment,
  IsoDateTime,
  ResolveQueueItemWithThread,
  ResolveStage,
  ResolveThreadState,
} from '@goodboy/types';
import { buildItem, buildThread } from '../../../app/components/MockScene/scenes/resolveSeed';
import { noteThreadId } from '../../resolve/notes/noteThread';
import { noteFixesOf } from './noteFixes';

const NOTE_ID = 'note-ledger-retry';

type SeedParams = {
  readonly stage: ResolveStage;
  readonly state: ResolveThreadState;
  readonly isClosed?: boolean;
  readonly replyDraft?: string | null;
  readonly commitShas?: ReadonlyArray<string> | null;
  readonly isDelivered?: boolean;
};

const noteOf = ({ isClosed = false }: Pick<SeedParams, 'isClosed'>): DiffComment => ({
  id: NOTE_ID,
  sessionId: 'session-harborline' as DiffComment['sessionId'],
  filePath: 'ledger-core/src/ledgerClient.ts',
  body: 'Why is this retry here? Move it to the client.',
  status: isClosed ? 'resolved' : 'open',
  createdAt: '2026-10-10T09:00:00.000Z' as IsoDateTime,
  anchor: { side: 'new', lineNumber: 12 },
  authorKind: 'user',
});

const entryOf = ({
  stage,
  state,
  replyDraft = null,
  commitShas = null,
  isDelivered = false,
}: SeedParams): ResolveQueueItemWithThread => {
  const threadId = noteThreadId({ noteId: NOTE_ID });
  return {
    item: buildItem({
      id: 'item-ledger-retry',
      threadId,
      approvalState: 'none',
      approvedRevision: null,
      deferredAt: null,
      deliveredAt: isDelivered ? 1 : null,
      candidateRevision: 1,
      createdMinutesAgo: 8,
    }),
    thread: {
      ...buildThread({
        threadId,
        state,
        stage,
        revision: 1,
        activeAttemptId: null,
        disposition: commitShas === null ? null : 'fix',
        replyDraft,
        question: null,
        createdMinutesAgo: 8,
      }),
      originKind: 'diff_comment',
      diffCommentId: NOTE_ID,
      commitShas,
    },
  };
};

const fixOf = (seed: SeedParams | null) => {
  const [fix] = noteFixesOf({
    notes: [noteOf({ isClosed: seed?.isClosed ?? false })],
    entries: seed === null ? [] : [entryOf(seed)],
    attempts: [],
  });
  if (fix === undefined) {
    throw new Error('no note fix');
  }
  return fix;
};

describe('noteFixesOf', () => {
  it('gives an open note no state word and no result', () => {
    const fix = fixOf(null);

    expect(fix.word).toBeNull();
    expect(fix.hasResult).toBe(false);
    expect(fix.waiting).toBeNull();
  });

  it('reads Fix ready and counts as a waiting fix when the agent changed code', () => {
    const fix = fixOf({
      stage: 'proposed',
      state: 'fixed',
      replyDraft: 'Moved the retry into `ledgerClient`.',
      commitShas: ['90b1d57f1c4e'],
    });

    expect(fix.word).toBe('Fix ready');
    expect(fix.waiting).toBe('fix');
    expect(fix.hasResult).toBe(true);
  });

  it('reads Answered, never Fix ready, when the agent answered with no change', () => {
    const fix = fixOf({
      stage: 'proposed',
      state: 'fixed',
      replyDraft: 'Yes. `payments-api` sends null when the charge is pending.',
    });

    expect(fix.word).toBe('Answered');
    expect(fix.waiting).toBe('answer');
    expect(fix.hasResult).toBe(true);
  });

  it('reads Applied, never Replied, once the fix landed and the note closed', () => {
    const fix = fixOf({
      stage: 'resolved',
      state: 'closed',
      isClosed: true,
      isDelivered: true,
      replyDraft: 'Moved the retry into `ledgerClient`.',
      commitShas: ['90b1d57f1c4e'],
    });

    expect(fix.word).toBe('Applied');
    expect(fix.group).toBe('done');
    expect(fix.hasResult).toBe(true);
    expect(fix.waiting).toBeNull();
  });

  it('keeps Answered on a closed note, so the answer opens again', () => {
    const fix = fixOf({
      stage: 'resolved',
      state: 'closed',
      isClosed: true,
      isDelivered: true,
      replyDraft: 'Yes. `payments-api` sends null when the charge is pending.',
    });

    expect(fix.word).toBe('Answered');
    expect(fix.hasResult).toBe(true);
  });

  it('reads Closed on a note closed with no result', () => {
    const fix = fixOf({ stage: 'resolved', state: 'closed', isClosed: true, isDelivered: true });

    expect(fix.word).toBe('Closed');
    expect(fix.hasResult).toBe(false);
  });
});
