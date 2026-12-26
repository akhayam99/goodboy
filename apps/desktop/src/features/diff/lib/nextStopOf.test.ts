// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { FileDiff } from '@goodboy/types';
import type { DiffThread } from '../components/DiffView/types';
import { nextStopOf } from './nextStopOf';
import type { ViewedState } from './reviewedFiles';
import { waitingThreadsOf } from './waitingThreadsOf';

const PATHS = ['src/ledger/ledgerClient.ts', 'src/webhooks/applyWebhook.ts', 'test/apply.test.ts'];

const FILES = PATHS.map((path): FileDiff => ({
  path,
  status: 'modified',
  additions: 1,
  deletions: 0,
  binary: false,
  hunks: [],
}));

type ThreadParams = {
  readonly id: string;
  readonly filePath: string;
  readonly line?: number;
  readonly waiting?: DiffThread['waiting'];
  readonly isResolved?: boolean;
};

const threadOf = ({
  id,
  filePath,
  line = 1,
  waiting = 'fix',
  isResolved = false,
}: ThreadParams): DiffThread => ({
  id,
  filePath,
  anchor: { side: 'new', lineNumber: line },
  body: 'Cap the retries at three.',
  tone: 'neutral',
  author: 'You',
  isAgent: false,
  source: 'note',
  host: null,
  createdAt: '2026-10-10T09:00:00.000Z',
  statusLabel: '',
  isResolved,
  waiting,
  canEdit: false,
  canReopen: false,
});

type StopParams = {
  readonly states?: Readonly<Record<string, ViewedState>>;
  readonly threads?: ReadonlyArray<DiffThread>;
  readonly seen?: ReadonlyArray<string>;
  readonly active?: string | null;
};

const stopOf = ({ states = {}, threads = [], seen = [], active = null }: StopParams) => {
  const stop = nextStopOf({
    files: FILES,
    waiting: waitingThreadsOf({ threads, paths: PATHS, isWholeDiff: true }),
    seenThreadIds: new Set(seen),
    stateOf: ({ path }) => states[path] ?? 'none',
    active,
  });
  return stop?.kind === 'thread' ? stop.thread.id : (stop?.path ?? null);
};

const [CLIENT = '', APPLY = '', TEST = ''] = PATHS;

describe('the next stop', () => {
  it('goes first to what waits for you, in the order of the code', () => {
    const threads = [
      threadOf({ id: 'late', filePath: TEST }),
      threadOf({ id: 'second', filePath: APPLY, line: 30, waiting: 'answer' }),
      threadOf({ id: 'first', filePath: APPLY, line: 4 }),
      threadOf({ id: 'open', filePath: CLIENT, waiting: null }),
      threadOf({ id: 'over', filePath: CLIENT, isResolved: true }),
    ];

    expect(stopOf({ threads })).toBe('first');
    expect(stopOf({ threads, seen: ['first'] })).toBe('second');
    expect(stopOf({ threads, seen: ['first', 'second'] })).toBe('late');
  });

  it('then goes to a file that changed since you viewed it, before the ones never viewed', () => {
    expect(stopOf({ states: { [TEST]: 'stale' }, active: CLIENT })).toBe(TEST);
  });

  it('then to the next file, from the one in view, and wraps', () => {
    expect(stopOf({ active: CLIENT })).toBe(APPLY);
    expect(stopOf({ active: TEST })).toBe(CLIENT);
  });

  it('passes the viewed files and the ones still checked', () => {
    expect(
      stopOf({ states: { [APPLY]: 'viewed', [TEST]: 'checking' }, active: CLIENT }),
    ).toBeNull();
  });

  it('comes back to what waits when no file is left', () => {
    const states = { [CLIENT]: 'viewed', [APPLY]: 'viewed', [TEST]: 'viewed' } as const;
    const threads = [threadOf({ id: 'fix', filePath: APPLY })];

    expect(stopOf({ states, threads, seen: ['fix'], active: APPLY })).toBe('fix');
    expect(stopOf({ states, active: APPLY })).toBeNull();
  });

  it('puts a comment whose file is gone last, and only for the whole change', () => {
    const threads = [
      threadOf({ id: 'gone', filePath: 'src/seenEvents.ts' }),
      threadOf({ id: 'here', filePath: TEST }),
    ];

    expect(
      waitingThreadsOf({ threads, paths: PATHS, isWholeDiff: true }).map(({ id }) => id),
    ).toEqual(['here', 'gone']);
    expect(
      waitingThreadsOf({ threads, paths: PATHS, isWholeDiff: false }).map(({ id }) => id),
    ).toEqual(['here']);
  });
});
