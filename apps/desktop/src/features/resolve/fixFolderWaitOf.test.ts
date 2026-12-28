// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { brandId, type AgentId } from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import {
  FIX_RUN_MOUNT,
  QUEUE_ITEMS,
  SESSION_ID,
} from '../../app/components/MockScene/scenes/resolveSeed';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../store/storyHarness';
import type { ResolveCandidateWithItems } from '../../store/slices/resolve/state';
import type { DiffThread } from '../diff/components/DiffView/types';
import { UndoFixButton } from '../diff/components/DiffView/UndoFixButton';
import { fixFolderWaitOf } from './fixFolderWaitOf';

const WAIT = 'Available when Fix the push finishes.';
const WORKTREE = FIX_RUN_MOUNT.worktreePath ?? '';

type FixParams = {
  readonly index: number;
  readonly state: 'ready' | 'integrated';
  readonly canUndo?: boolean;
  readonly worktreePath?: string;
};

const threadIdOf = ({ index }: Pick<FixParams, 'index'>): string =>
  QUEUE_ITEMS[index]?.thread.threadId ?? '';

const fixOf = ({
  index,
  state,
  canUndo = false,
  worktreePath = WORKTREE,
}: FixParams): ResolveCandidateWithItems => ({
  candidate: {
    id: `candidate-${index}`,
    sessionId: SESSION_ID,
    revision: 1,
    baseSha: 'base',
    candidateSha: `fix-${index}`,
    worktreePath,
    mountTarget: null,
    state,
    integratedSha: null,
    createdAt: 1,
    updatedAt: 1,
  },
  items: [
    {
      candidateId: `candidate-${index}`,
      queueItemId: QUEUE_ITEMS[index]?.item.id ?? '',
      itemRevision: 1,
    },
  ],
  ...(canUndo && { undo: 'commit' as const }),
});

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  cleanup();
  await resetStoryStore();
  useAppStore.setState({
    sessionProjectMounts: { [SESSION_ID]: [FIX_RUN_MOUNT] },
    sessionResolveQueueItems: { [SESSION_ID]: QUEUE_ITEMS },
    sessionResolveCandidates: {
      [SESSION_ID]: [
        fixOf({ index: 0, state: 'ready' }),
        fixOf({ index: 1, state: 'integrated', canUndo: true }),
        fixOf({ index: 2, state: 'integrated' }),
        fixOf({ index: 3, state: 'ready', worktreePath: '/work/notify-relay' }),
      ],
    },
    sessionPhaseRuns: {
      [SESSION_ID]: [
        anAgent({
          id: brandId<AgentId>({ value: 'push-fixer' }),
          sessionId: SESSION_ID,
          name: 'Fix the push',
          kind: 'implementer',
          status: 'running',
          mountId: FIX_RUN_MOUNT.mountId,
        }),
      ],
    },
  });
});

const waitOf = ({ indexes }: { readonly indexes: ReadonlyArray<number> }): string | null =>
  fixFolderWaitOf({
    state: useAppStore.getState(),
    sessionId: SESSION_ID,
    threadIds: indexes.map((index) => threadIdOf({ index })),
  });

describe('fixFolderWaitOf', () => {
  it.each([
    ['a ready fix waits', [0], WAIT],
    ['a fix that can be undone waits', [1], WAIT],
    ['a fix with nothing left to undo does not', [2], null],
    ['a fix of another folder does not', [3], null],
    ['a comment with no fix does not', [4], null],
    ['many wait when one of them does', [4, 3, 0], WAIT],
    ['nothing chosen does not', [], null],
  ])('%s', (_name, indexes, expected) => {
    expect(waitOf({ indexes })).toBe(expected);
  });

  it('holds Undo on the line of an applied fix, with the reason beside it', () => {
    const onUndoFix = vi.fn(async () => undefined);
    const thread: DiffThread = {
      id: 'note-1',
      filePath: 'src/ledger.ts',
      anchor: null,
      body: 'Say which event failed',
      tone: 'success',
      author: 'You',
      isAgent: false,
      source: 'note',
      host: null,
      createdAt: '2026-12-24T09:00:00.000Z',
      statusLabel: 'Applied',
      isResolved: true,
      fixTarget: { sessionId: SESSION_ID, threadId: threadIdOf({ index: 1 }) },
      canEdit: false,
      canReopen: false,
      canUndo: true,
    };
    render(
      createElement(UndoFixButton, {
        thread,
        comments: {
          threads: [],
          submitLabel: 'Add comment',
          composerLabel: 'Comment',
          allowFileLevel: true,
          onSubmit: async () => undefined,
          onUndoFix,
        },
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));

    expect(onUndoFix).not.toHaveBeenCalled();
    screen.getByText(WAIT);
  });
});
