import { describe, expect, it } from 'vitest';
import type { DiffThread } from '../components/DiffView/types';
import { diffResultsOf } from './diffResults';

type ThreadParams = {
  readonly id: string;
  readonly filePath: string;
  readonly line: number;
  readonly waiting: DiffThread['waiting'];
  readonly isResolved?: boolean;
};

const threadOf = ({
  id,
  filePath,
  line,
  waiting,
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

const PATHS = ['ledger-core/src/ledger.ts', 'ledger-core/src/rounding.ts'];

describe('diffResultsOf', () => {
  it('counts fixes and answers in one label, in the order of the diff', () => {
    const results = diffResultsOf({
      threads: [
        threadOf({ id: 'c', filePath: PATHS[1] ?? '', line: 4, waiting: 'fix' }),
        threadOf({ id: 'b', filePath: PATHS[0] ?? '', line: 30, waiting: 'answer' }),
        threadOf({ id: 'a', filePath: PATHS[0] ?? '', line: 8, waiting: 'fix' }),
        threadOf({ id: 'open', filePath: PATHS[0] ?? '', line: 2, waiting: null }),
        threadOf({
          id: 'done',
          filePath: PATHS[0] ?? '',
          line: 3,
          waiting: 'fix',
          isResolved: true,
        }),
      ],
      paths: PATHS,
      isWholeDiff: true,
    });

    expect(results.label).toBe('2 fixes ready, 1 answer');
    expect(results.threads.map((thread) => thread.id)).toEqual(['a', 'b', 'c']);
  });

  it('reads one answer alone and nothing at zero', () => {
    const one = diffResultsOf({
      threads: [threadOf({ id: 'a', filePath: PATHS[0] ?? '', line: 8, waiting: 'answer' })],
      paths: PATHS,
      isWholeDiff: true,
    });
    const none = diffResultsOf({ threads: [], paths: PATHS, isWholeDiff: true });

    expect(one.label).toBe('1 answer');
    expect(none).toEqual({ threads: [], label: '' });
  });

  it('counts a result on a file that left the diff first, only on the whole diff', () => {
    const gone = threadOf({
      id: 'gone',
      filePath: 'ledger-core/src/old.ts',
      line: 1,
      waiting: 'fix',
    });
    const here = threadOf({ id: 'here', filePath: PATHS[0] ?? '', line: 1, waiting: 'fix' });

    const whole = diffResultsOf({ threads: [here, gone], paths: PATHS, isWholeDiff: true });
    const part = diffResultsOf({ threads: [here, gone], paths: PATHS, isWholeDiff: false });

    expect(whole.threads.map((thread) => thread.id)).toEqual(['gone', 'here']);
    expect(part.threads.map((thread) => thread.id)).toEqual(['here']);
    expect(part.label).toBe('1 fix ready');
  });
});
