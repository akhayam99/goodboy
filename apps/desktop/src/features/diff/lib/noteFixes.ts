import type { Tone } from '@goodboy/ui';
import type { DiffComment, ResolveAttempt, ResolveQueueItemWithThread } from '@goodboy/types';
import { buildResolveQueueRows, type ResolveQueueRow } from '../../resolve/buildResolveQueueRows';
import { RESOLVE_WORD_LABEL } from '../../resolve/commentProjection';
import { noteIdOfThread, noteThreadId } from '../../resolve/notes/noteThread';
import type { ThreadWork, WaitingResult } from '../components/DiffView/types';
import { threadWorkOf } from './threadWorkOf';
import { waitingOf } from './waitingOf';
import {
  REVIEW_COMMENT_TONE,
  commentOutcomeOfRow,
  reviewCommentStateOf,
  reviewCommentWord,
  type ReviewCommentState,
} from '../../resolve/reviewCommentState';

export type NoteFixGroup = 'open' | 'working' | 'needs' | 'ready' | 'failed' | 'done';

const CLOSED_NOTE_WORD = 'Closed';

const RESULT_WORDS: ReadonlySet<string> = new Set([
  RESOLVE_WORD_LABEL.applied,
  RESOLVE_WORD_LABEL.answered,
]);

export type NoteFix = {
  readonly note: DiffComment;
  readonly threadId: string;
  readonly state: ReviewCommentState | null;
  readonly group: NoteFixGroup;
  readonly word: string | null;
  readonly tone: Tone;
  readonly waiting: WaitingResult | null;
  readonly hasResult: boolean;
  readonly isClosed: boolean;
  readonly canReopen: boolean;
  readonly work: ThreadWork | null;
};

type Params = {
  readonly notes: ReadonlyArray<DiffComment>;
  readonly entries: ReadonlyArray<ResolveQueueItemWithThread>;
  readonly attempts: ReadonlyArray<ResolveAttempt>;
};

export const FIX_GROUP_OF_STATE: Record<ReviewCommentState, NoteFixGroup> = {
  new: 'open',
  drafting: 'working',
  needs: 'needs',
  ready: 'ready',
  edited: 'ready',
  outdated: 'ready',
  failed: 'failed',
  accepted: 'done',
  replied: 'done',
  skipped: 'done',
  pushed: 'done',
  resolved: 'done',
};

const noteIdOfRow = ({ row }: { readonly row: ResolveQueueRow }): string | null =>
  row.thread.diffCommentId ?? noteIdOfThread({ threadId: row.thread.threadId });

const wordOf = ({
  state,
  row,
  isClosed,
}: {
  readonly state: ReviewCommentState | null;
  readonly row: ResolveQueueRow | undefined;
  readonly isClosed: boolean;
}): string | null => {
  if (row === undefined || state === null || state === 'new') {
    return isClosed ? CLOSED_NOTE_WORD : null;
  }
  const word = reviewCommentWord({ state, row });
  return isClosed && !RESULT_WORDS.has(word) ? CLOSED_NOTE_WORD : word;
};

export const noteFixesOf = ({ notes, entries, attempts }: Params): ReadonlyArray<NoteFix> => {
  const rows = buildResolveQueueRows({
    entries: entries.filter((entry) => entry.thread.originKind === 'diff_comment'),
    attempts,
    deliveryReceipts: [],
    comments: [],
    notes,
  });
  const latest = new Map<string, ResolveQueueRow>();
  for (const row of rows) {
    const noteId = noteIdOfRow({ row });
    if (noteId === null) {
      continue;
    }
    const current = latest.get(noteId);
    if (current === undefined || row.thread.generation > current.thread.generation) {
      latest.set(noteId, row);
    }
  }
  return notes.map((note): NoteFix => {
    const row = latest.get(note.id);
    const isClosed = note.status === 'resolved';
    const state = row === undefined ? null : reviewCommentStateOf({ row });
    const group = isClosed ? 'done' : state === null ? 'open' : FIX_GROUP_OF_STATE[state];
    const word = wordOf({ state, row, isClosed });
    const outcome = row === undefined ? null : commentOutcomeOfRow({ row });
    return {
      note,
      threadId: row?.thread.threadId ?? noteThreadId({ noteId: note.id }),
      state,
      group,
      word,
      tone: state === null || state === 'new' ? 'primary' : REVIEW_COMMENT_TONE[state],
      waiting: waitingOf({ group, outcome }),
      hasResult:
        group === 'needs' ||
        group === 'ready' ||
        group === 'failed' ||
        (word !== null && RESULT_WORDS.has(word)),
      isClosed,
      canReopen: isClosed && (state === null || state === 'new' || state === 'resolved'),
      work: isClosed || row === undefined ? null : threadWorkOf({ row, state }),
    };
  });
};
