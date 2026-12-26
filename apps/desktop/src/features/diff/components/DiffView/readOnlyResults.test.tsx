// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import type { FileDiff, ResolveCandidate } from '@goodboy/types';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { CTX_SESSION_ID } from '../../../../app/components/MockScene/scenes/brand/contextBase';
import { APPLY_WEBHOOK_PATH } from '../../../../app/components/MockScene/scenes/brand/contextDiffPatch';
import { MOUNT_TARGET } from '../../../../app/components/MockScene/scenes/resolveSeed';
import { NOTE_IDS } from '../../../../app/components/MockScene/scenes/resolveNotesSeed';
import { seedNotesScene } from '../../../../app/components/MockScene/scenes/testing/notesSeed';
import { ObjectMenuProvider } from '../../../actions/components/ObjectMenuProvider';
import { noteThreadId } from '../../../resolve/notes/noteThread';
import { DiffView } from '.';
import type { DiffComments, DiffThread } from './types';

type NoteKey = keyof typeof NOTE_IDS;

type KeyParams = {
  readonly key: NoteKey;
};

type MountParams = KeyParams & {
  readonly isReadOnly: boolean;
};

const ANSWER = 'Renamed amt to amountMinor in the handler and its test.';

const SMALL_DIFF = [
  `diff --git a/${APPLY_WEBHOOK_PATH} b/${APPLY_WEBHOOK_PATH}`,
  'index 1111111..2222222 100644',
  `--- a/${APPLY_WEBHOOK_PATH}`,
  `+++ b/${APPLY_WEBHOOK_PATH}`,
  '@@ -17,3 +17,3 @@',
  ' const first = 1;',
  '-const amt = 2;',
  '+const amountMinor = 2;',
  ' const last = 3;',
  '',
].join('\n');

const FILE: FileDiff = {
  path: APPLY_WEBHOOK_PATH,
  status: 'modified',
  additions: 1,
  deletions: 1,
  binary: false,
  hunks: [
    {
      header: '@@ -17,3 +17,3 @@',
      oldStart: 17,
      oldLines: 3,
      newStart: 17,
      newLines: 3,
      lines: [
        { kind: 'context', oldLine: 17, newLine: 17, text: 'const first = 1;' },
        { kind: 'del', oldLine: 18, newLine: null, text: 'const amt = 1;' },
        { kind: 'add', oldLine: null, newLine: 18, text: 'const amt = 2;' },
        { kind: 'context', oldLine: 19, newLine: 19, text: 'const last = 3;' },
      ],
    },
  ],
};

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  localStorage.clear();
  Element.prototype.scrollIntoView = vi.fn();
  stubStoryInvoke({
    db_select: [],
    db_execute: { rowsAffected: 0 },
    db_transaction: { status: 'committed', results: [] },
    worktree_diff_range: SMALL_DIFF,
  });
  seedNotesScene({ variant: 'all' });
});

afterEach(cleanup);

const threadIdOf = ({ key }: KeyParams): string => noteThreadId({ noteId: NOTE_IDS[key] });

const seedReadyFix = (): void => {
  const id = `mock-note-attempt-${NOTE_IDS.ready}`;
  const candidate: ResolveCandidate = {
    id,
    sessionId: CTX_SESSION_ID,
    revision: 1,
    baseSha: 'c81f4a20d95e73b6f10c8a4d29e75b3f60c19d84',
    candidateSha: 'e37b92c05a1f8d4e6b27c90a3f5d81e402b7c96a',
    worktreePath: MOUNT_TARGET.worktreePath,
    mountTarget: MOUNT_TARGET,
    state: 'ready',
    integratedSha: null,
    createdAt: 1,
    updatedAt: 1,
  };
  const queue = useAppStore.getState().sessionResolveQueueItems[CTX_SESSION_ID] ?? [];
  useAppStore.setState({
    sessionResolveQueueItems: {
      [CTX_SESSION_ID]: queue.map((entry) =>
        entry.thread.threadId === threadIdOf({ key: 'ready' })
          ? {
              item: entry.item,
              thread: { ...entry.thread, replyDraft: ANSWER, commitShas: ['e37b92c05a1f'] },
            }
          : entry,
      ),
    },
    sessionResolveCandidates: {
      [CTX_SESSION_ID]: [
        {
          candidate,
          items: [
            {
              candidateId: id,
              queueItemId: `mock-note-item-${NOTE_IDS.ready}`,
              itemRevision: 1,
            },
          ],
        },
      ],
    },
  });
};

const threadOf = ({ key }: KeyParams): DiffThread => ({
  id: `note-${key}`,
  filePath: FILE.path,
  anchor: { side: 'new', lineNumber: 18 },
  body: 'Name the amount in minor units',
  tone: 'neutral',
  author: 'You',
  isAgent: false,
  source: 'note',
  host: null,
  createdAt: '2026-10-10T09:00:00.000Z',
  statusLabel: 'Open',
  isResolved: false,
  canEdit: true,
  canReopen: false,
  hasResult: key !== 'open',
  fixTarget: { sessionId: CTX_SESSION_ID, threadId: threadIdOf({ key }) },
});

const commentsOf = ({ key }: KeyParams): DiffComments => ({
  threads: [threadOf({ key })],
  submitLabel: 'Add comment',
  composerLabel: 'Comment',
  allowFileLevel: true,
  onSubmit: vi.fn(),
  onEdit: vi.fn(async () => undefined),
  onDelete: vi.fn(),
  onReply: vi.fn(async () => undefined),
});

const mount = ({ key, isReadOnly }: MountParams): void => {
  render(
    <ToastProvider>
      <ObjectMenuProvider>
        <DiffView files={[FILE]} comments={commentsOf({ key })} isReadOnly={isReadOnly} />
      </ObjectMenuProvider>
    </ToastProvider>,
  );
};

const card = (): HTMLElement => screen.getByRole('article', { name: /^Comment from You/ });

describe('the result of a comment in a read only diff', () => {
  it('keeps the answer and the change of a ready fix, with nothing to press', async () => {
    seedReadyFix();
    mount({ key: 'ready', isReadOnly: true });

    const block = within(card()).getByRole('group', { name: 'Result' });
    expect(block.textContent).toContain(ANSWER);
    await waitFor(() => expect(block.textContent).toContain('const amountMinor = 2;'));
    expect(within(block).queryByRole('button', { name: /^Apply/ })).toBeNull();
    expect(within(block).queryByRole('button', { name: 'Discard' })).toBeNull();
    expect(within(block).queryByRole('button', { name: 'Reply' })).toBeNull();
    expect(within(block).queryByRole('textbox')).toBeNull();
  });

  it('offers Fix on an open comment only when the diff can change', () => {
    mount({ key: 'open', isReadOnly: false });
    within(card()).getByRole('button', { name: 'Fix' });
    cleanup();

    mount({ key: 'open', isReadOnly: true });
    expect(within(card()).queryByRole('button', { name: 'Fix' })).toBeNull();
  });

  it('still offers Apply, Reply and Discard on a diff you can change', () => {
    seedReadyFix();
    mount({ key: 'ready', isReadOnly: false });

    const block = within(within(card()).getByRole('group', { name: 'Result' }));
    block.getByRole('button', { name: 'Apply' });
    block.getByRole('button', { name: 'Reply' });
    block.getByRole('button', { name: 'Discard' });
  });

  it('gives a failed fix its reason, with no Retry and no Reply', () => {
    mount({ key: 'failed', isReadOnly: true });

    const block = within(within(card()).getByRole('group', { name: 'Result' }));
    block.getByText('The agent stopped before it finished');
    expect(block.queryByRole('button', { name: 'Retry' })).toBeNull();
    expect(block.queryByRole('button', { name: 'Reply' })).toBeNull();
  });

  it('shows what the fix run asked, with no form to answer it', () => {
    mount({ key: 'needs', isReadOnly: true });

    const question = within(
      within(card()).getByRole('group', { name: 'Question from the fix run' }),
    );
    question.getByText('Reject in the API layer, or here before the gateway call?');
    expect(question.queryByRole('textbox')).toBeNull();
    expect(question.queryByRole('radio')).toBeNull();
    expect(question.queryByRole('button')).toBeNull();
  });
});
