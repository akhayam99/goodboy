// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { brandId, type AgentId, type ResolveCandidate, type ResolveThread } from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
import { noteThreadId } from '../../notes/noteThread';
import { ThreadCommentResult } from '../../ThreadCommentResult';

type StoreState = ReturnType<StoryStore['getState']>;

type NoteKey = keyof typeof NOTE_IDS;

type PatchParams = {
  readonly key: NoteKey;
  readonly patch: Partial<ResolveThread>;
};

type CandidateParams = {
  readonly keys: ReadonlyArray<NoteKey>;
  readonly state: ResolveCandidate['state'];
};

type MountParams = {
  readonly key: NoteKey;
  readonly onGoToComment?: (target: { threadId: string }) => void;
  readonly onShowInDiff?: (place: { path: string; line: number | null }) => void;
  readonly canShowInDiff?: (place: { path: string; line: number | null }) => boolean;
};

const ANSWER = 'Renamed `amt` to **amountMinor** in the handler and its test.';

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

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({
    db_select: [],
    db_execute: { rowsAffected: 0 },
    db_transaction: { status: 'committed', results: [] },
    worktree_diff_range: SMALL_DIFF,
  });
  seedNotesScene({ variant: 'all' });
});

afterEach(cleanup);

const stub = (actions: Partial<StoreState>): void => {
  useAppStore.setState(actions);
};

const threadOf = ({ key }: { readonly key: NoteKey }): string =>
  noteThreadId({ noteId: NOTE_IDS[key] });

const patchThread = ({ key, patch }: PatchParams): void => {
  const queue = useAppStore.getState().sessionResolveQueueItems[CTX_SESSION_ID] ?? [];
  stub({
    sessionResolveQueueItems: {
      [CTX_SESSION_ID]: queue.map((entry) =>
        entry.thread.threadId === threadOf({ key })
          ? { item: entry.item, thread: { ...entry.thread, ...patch } }
          : entry,
      ),
    },
  });
};

const seedCandidate = ({ keys, state }: CandidateParams): void => {
  const id = `mock-note-attempt-${NOTE_IDS[keys[0] ?? 'ready']}`;
  const candidate: ResolveCandidate = {
    id,
    sessionId: CTX_SESSION_ID,
    revision: 1,
    baseSha: 'c81f4a20d95e73b6f10c8a4d29e75b3f60c19d84',
    candidateSha: 'e37b92c05a1f8d4e6b27c90a3f5d81e402b7c96a',
    worktreePath: MOUNT_TARGET.worktreePath,
    mountTarget: MOUNT_TARGET,
    state,
    integratedSha: state === 'integrated' ? 'e37b92c05a1f8d4e6b27c90a3f5d81e402b7c96a' : null,
    createdAt: 1,
    updatedAt: 1,
  };
  stub({
    sessionResolveCandidates: {
      [CTX_SESSION_ID]: [
        {
          candidate,
          items: keys.map((key) => ({
            candidateId: id,
            queueItemId: `mock-note-item-${NOTE_IDS[key]}`,
            itemRevision: 1,
          })),
        },
      ],
    },
  });
};

const mount = ({ key, onGoToComment, onShowInDiff, canShowInDiff }: MountParams): void => {
  render(
    <ToastProvider>
      <ThreadCommentResult
        sessionId={CTX_SESSION_ID}
        threadId={threadOf({ key })}
        onGoToComment={onGoToComment}
        onShowInDiff={onShowInDiff}
        canShowInDiff={canShowInDiff}
      />
    </ToastProvider>,
  );
};

const block = (): HTMLElement => screen.getByRole('group', { name: 'Result' });

describe('CommentResult', () => {
  it('shows the answer, the whole change and Apply for a ready fix', async () => {
    patchThread({ key: 'ready', patch: { replyDraft: ANSWER, commitShas: ['e37b92c05a1f'] } });
    seedCandidate({ keys: ['ready'], state: 'ready' });
    const acceptReviewComments = vi.fn<StoreState['acceptReviewComments']>(async () => ({
      acceptedCount: 1,
      failures: [],
    }));
    stub({ acceptReviewComments });
    mount({ key: 'ready' });

    expect(within(block()).getByText('amountMinor').tagName).toBe('STRONG');
    await waitFor(() => expect(block().textContent).toContain('const amountMinor = 2;'));
    within(block()).getByRole('button', { name: 'Discard' });
    fireEvent.click(within(block()).getByRole('button', { name: 'Apply' }));
    await waitFor(() =>
      expect(acceptReviewComments).toHaveBeenCalledWith({
        sessionId: CTX_SESSION_ID,
        threadIds: [threadOf({ key: 'ready' })],
      }),
    );
  });

  it('says a change that cannot be read in one sentence and reads it again on Retry', async () => {
    let isBroken = true;
    stubStoryInvoke({
      db_select: [],
      db_execute: { rowsAffected: 0 },
      db_transaction: { status: 'committed', results: [] },
      worktree_diff_range: () => {
        if (isBroken) {
          throw new Error("Cannot read properties of undefined (reading 'invoke')");
        }
        return SMALL_DIFF;
      },
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    patchThread({ key: 'ready', patch: { replyDraft: ANSWER, commitShas: ['e37b92c05a1f'] } });
    seedCandidate({ keys: ['ready'], state: 'ready' });
    mount({ key: 'ready' });

    await within(block()).findByText("This change can't be shown right now.");
    expect(block().textContent).not.toContain('Cannot read properties');
    expect(warn).toHaveBeenCalled();
    isBroken = false;
    const change = within(within(block()).getByRole('group', { name: 'Proposed change' }));
    fireEvent.click(change.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(block().textContent).toContain('const amountMinor = 2;'));
    expect(block().textContent).not.toContain("This change can't be shown right now.");
    warn.mockRestore();
  });

  it('sends a reply on a ready fix back to the same agent, with the words', async () => {
    patchThread({ key: 'ready', patch: { replyDraft: ANSWER, commitShas: ['e37b92c05a1f'] } });
    seedCandidate({ keys: ['ready'], state: 'ready' });
    const replyToReadyFix = vi.fn<StoreState['replyToReadyFix']>(async () => undefined);
    const continueResolveThreads = vi.fn<StoreState['continueResolveThreads']>(
      async () => undefined,
    );
    stub({ replyToReadyFix, continueResolveThreads });
    mount({ key: 'ready' });

    fireEvent.click(within(block()).getByRole('button', { name: 'Reply' }));
    expect(block().textContent).not.toContain('before you reply');
    const field = within(block()).getByRole('textbox', { name: 'Your reply' });
    fireEvent.change(field, { target: { value: 'Log the account id too' } });
    fireEvent.click(within(block()).getByRole('button', { name: 'Send reply' }));

    await waitFor(() =>
      expect(replyToReadyFix).toHaveBeenCalledWith({
        sessionId: CTX_SESSION_ID,
        threadId: threadOf({ key: 'ready' }),
        hint: 'Log the account id too',
      }),
    );
    expect(continueResolveThreads).not.toHaveBeenCalled();
    await waitFor(() => expect(within(block()).queryByRole('textbox')).toBeNull());
  });

  it('keeps the words and the fix when the reply on a ready fix does not start', async () => {
    patchThread({ key: 'ready', patch: { replyDraft: ANSWER, commitShas: ['e37b92c05a1f'] } });
    seedCandidate({ keys: ['ready'], state: 'ready' });
    const replyToReadyFix = vi.fn<StoreState['replyToReadyFix']>(async () => {
      throw new Error('The fix run did not start');
    });
    const reportError = vi.fn<StoreState['reportError']>(async () => undefined);
    stub({ replyToReadyFix, reportError });
    mount({ key: 'ready' });

    fireEvent.click(within(block()).getByRole('button', { name: 'Reply' }));
    fireEvent.change(within(block()).getByRole('textbox', { name: 'Your reply' }), {
      target: { value: 'Log the account id too' },
    });
    fireEvent.click(within(block()).getByRole('button', { name: 'Send reply' }));

    await waitFor(() =>
      expect(reportError).toHaveBeenCalledWith(
        expect.objectContaining({ title: "Couldn't send the reply" }),
      ),
    );
    const kept = within(block()).getByRole('textbox', { name: 'Your reply' });
    expect(kept instanceof HTMLTextAreaElement && kept.value).toBe('Log the account id too');
    within(block()).getByRole('button', { name: 'Apply' });
  });

  it('counts a shared fix on the button and links the other comment', () => {
    patchThread({ key: 'ready', patch: { replyDraft: ANSWER, commitShas: ['e37b92c05a1f'] } });
    patchThread({
      key: 'open',
      patch: {
        state: 'fixed',
        stage: 'proposed',
        disposition: 'fix',
        commitShas: ['e37b92c05a1f'],
      },
    });
    seedCandidate({ keys: ['ready', 'open'], state: 'ready' });
    const onGoToComment = vi.fn();
    mount({ key: 'ready', onGoToComment });

    within(block()).getByRole('button', { name: 'Apply 2 fixes' });
    expect(block().textContent).toContain('Also fixes:');
    fireEvent.click(within(block()).getByRole('button', { name: /Cap the backoff/ }));
    expect(onGoToComment).toHaveBeenCalledWith({ threadId: threadOf({ key: 'open' }) });
  });

  it('reads an answer as an answer with Reply and Close comment, never as a fix', async () => {
    patchThread({
      key: 'ready',
      patch: { state: 'answered', disposition: 'no_change', replyDraft: ANSWER, commitShas: null },
    });
    const closeResolvedNote = vi.fn<StoreState['closeResolvedNote']>(async () => undefined);
    stub({ closeResolvedNote });
    mount({ key: 'ready' });

    within(block()).getByText('amountMinor');
    expect(within(block()).queryByRole('button', { name: /Apply/ })).toBeNull();
    expect(block().textContent).not.toMatch(/Fix ready|Won't fix/);
    fireEvent.click(within(block()).getByRole('button', { name: 'Close comment' }));
    await waitFor(() =>
      expect(closeResolvedNote).toHaveBeenCalledWith({
        sessionId: CTX_SESSION_ID,
        threadId: threadOf({ key: 'ready' }),
      }),
    );
  });

  it('sends a reply back to the same agent and keeps the words when it fails', async () => {
    patchThread({
      key: 'ready',
      patch: { state: 'answered', disposition: 'no_change', replyDraft: ANSWER, commitShas: null },
    });
    const continueResolveThreads = vi.fn<StoreState['continueResolveThreads']>(async () => {
      throw new Error('offline');
    });
    const reportError = vi.fn<StoreState['reportError']>(async () => undefined);
    stub({ continueResolveThreads, reportError });
    mount({ key: 'ready' });

    fireEvent.click(within(block()).getByRole('button', { name: 'Reply' }));
    const field = within(block()).getByRole('textbox', { name: 'Your reply' });
    fireEvent.change(field, { target: { value: 'Keep the old name in the log line' } });
    fireEvent.click(within(block()).getByRole('button', { name: 'Send reply' }));
    await waitFor(() =>
      expect(continueResolveThreads).toHaveBeenCalledWith({
        sessionId: CTX_SESSION_ID,
        threadIds: [threadOf({ key: 'ready' })],
        hint: 'Keep the old name in the log line',
      }),
    );
    const kept = within(block()).getByRole('textbox', { name: 'Your reply' });
    expect(kept instanceof HTMLTextAreaElement && kept.value).toBe(
      'Keep the old name in the log line',
    );
  });

  it('keeps the answer and folds the change once the fix is applied', async () => {
    patchThread({
      key: 'done',
      patch: { disposition: 'fix', replyDraft: ANSWER, commitShas: ['e37b92c05a1f'] },
    });
    seedCandidate({ keys: ['done'], state: 'integrated' });
    const onShowInDiff = vi.fn();
    mount({ key: 'done', onShowInDiff });

    within(block()).getByText('amountMinor');
    await waitFor(() => expect(block().textContent).toContain(APPLY_WEBHOOK_PATH));
    expect(block().textContent).not.toContain('const amountMinor = 2;');
    expect(within(block()).queryByRole('button', { name: /^Apply/ })).toBeNull();
    fireEvent.click(within(block()).getByRole('button', { name: 'Show in diff' }));
    expect(onShowInDiff).toHaveBeenCalledWith({ path: APPLY_WEBHOOK_PATH, line: 18 });
  });

  it('offers no way to the diff from the diff when the change has no place in it', async () => {
    patchThread({
      key: 'done',
      patch: { disposition: 'fix', replyDraft: ANSWER, commitShas: ['e37b92c05a1f'] },
    });
    seedCandidate({ keys: ['done'], state: 'integrated' });
    mount({ key: 'done', onShowInDiff: vi.fn(), canShowInDiff: () => false });

    await waitFor(() => expect(block().textContent).toContain(APPLY_WEBHOOK_PATH));
    expect(within(block()).queryByRole('button', { name: 'Show in diff' })).toBeNull();
    expect(within(block()).queryByRole('button', { name: /Open in Changes/ })).toBeNull();
  });

  it('says where it goes when the applied comment is read outside the diff', async () => {
    patchThread({
      key: 'done',
      patch: { disposition: 'fix', replyDraft: ANSWER, commitShas: ['e37b92c05a1f'] },
    });
    seedCandidate({ keys: ['done'], state: 'integrated' });
    mount({ key: 'done' });

    await waitFor(() => expect(block().textContent).toContain(APPLY_WEBHOOK_PATH));
    within(block()).getByRole('button', { name: /Open in Changes/ });
    expect(within(block()).queryByRole('button', { name: 'Show in diff' })).toBeNull();
  });

  it('gives the answer to the agent, as another voice under the comment', () => {
    patchThread({
      key: 'ready',
      patch: { state: 'answered', disposition: 'no_change', replyDraft: ANSWER, commitShas: null },
    });
    mount({ key: 'ready' });

    const answer = block().querySelector('[data-comment-answer]');
    const voice = answer?.querySelector('[data-person-kind="bot"]') ?? null;
    expect(voice?.textContent ?? '').not.toBe('');
  });

  it('gives a failed fix its reason, Retry and Reply', () => {
    mount({ key: 'failed' });

    const reason = within(block()).getByText('The agent stopped before it finished');
    expect(reason.getAttribute('role')).toBeNull();
    within(block()).getByRole('button', { name: 'Retry' });
    within(block()).getByRole('button', { name: 'Reply' });
  });

  it('names the field Your answer when the question has no choices', () => {
    mount({ key: 'needs' });

    const card = within(screen.getByRole('group', { name: 'Question from the fix run' }));
    expect(card.queryByRole('radio')).toBeNull();
    card.getByRole('textbox', { name: 'Your answer' });
    expect(card.queryByRole('textbox', { name: 'Or tell it something else' })).toBeNull();
  });
});

const PUSH_FIXER_ID = brandId<AgentId>({ value: 'push-fixer' });

const seatPushFixer = ({ status }: { readonly status: 'running' | 'completed' }): void =>
  act(() =>
    stub({
      sessionProjectMounts: {
        [CTX_SESSION_ID]: (useAppStore.getState().sessionProjectMounts[CTX_SESSION_ID] ?? [])
          .slice(0, 1)
          .map((held) => ({
            ...held,
            mountId: MOUNT_TARGET.mountId,
            worktreePath: MOUNT_TARGET.worktreePath,
          })),
      },
      sessionPhaseRuns: {
        [CTX_SESSION_ID]: [
          anAgent({
            id: PUSH_FIXER_ID,
            sessionId: CTX_SESSION_ID,
            name: 'Fix the push',
            kind: 'implementer',
            status,
            mountId: MOUNT_TARGET.mountId,
          }),
        ],
      },
    }),
  );

const readyFix = (): void => {
  patchThread({ key: 'ready', patch: { replyDraft: ANSWER, commitShas: ['e37b92c05a1f'] } });
  seedCandidate({ keys: ['ready'], state: 'ready' });
};

const refuseWith = ({ message }: { readonly message: string }) => {
  const reportError = vi.fn<StoreState['reportError']>(async () => undefined);
  stub({
    reportError,
    acceptReviewComments: async () => ({
      acceptedCount: 0,
      failures: [{ threadId: threadOf({ key: 'ready' }), message }],
    }),
  });
  return reportError;
};

describe('a ready fix while an agent works in its folder', () => {
  it('holds Apply with the reason beside it, and gives it back when the agent ends', async () => {
    readyFix();
    const acceptReviewComments = vi.fn<StoreState['acceptReviewComments']>(async () => ({
      acceptedCount: 1,
      failures: [],
    }));
    stub({ acceptReviewComments });
    seatPushFixer({ status: 'running' });
    mount({ key: 'ready' });

    const apply = () => within(block()).getByRole<HTMLButtonElement>('button', { name: 'Apply' });
    expect(apply().disabled).toBe(true);
    within(block()).getByText('Available when Fix the push finishes.');
    expect(
      within(block()).getByRole<HTMLButtonElement>('button', { name: 'Discard' }).disabled,
    ).toBe(false);

    seatPushFixer({ status: 'completed' });

    expect(apply().disabled).toBe(false);
    expect(within(block()).queryByText(/Available when/)).toBeNull();
    fireEvent.click(apply());
    await waitFor(() => expect(acceptReviewComments).toHaveBeenCalledOnce());
  });

  it('says a refusal whole beside the fix and nothing in the corner', async () => {
    const message = 'Something else writes in this folder now. Try again in a moment.';
    readyFix();
    const reportError = refuseWith({ message });
    mount({ key: 'ready' });

    fireEvent.click(within(block()).getByRole('button', { name: 'Apply' }));

    const alert = await within(block()).findByRole('alert');
    expect(alert.textContent).toBe(message);
    expect(reportError).not.toHaveBeenCalled();
  });

  it('drops the refusal once the reason to wait is on the page', async () => {
    readyFix();
    refuseWith({ message: 'Fix the push works in this folder. Stop it or wait.' });
    mount({ key: 'ready' });
    fireEvent.click(within(block()).getByRole('button', { name: 'Apply' }));
    await within(block()).findByRole('alert');

    seatPushFixer({ status: 'running' });
    expect(within(block()).queryByRole('alert')).toBeNull();
    seatPushFixer({ status: 'completed' });

    expect(within(block()).queryByRole('alert')).toBeNull();
  });

  it('reports the refusal when the fix is no longer on the page', async () => {
    readyFix();
    const reportError = vi.fn<StoreState['reportError']>(async () => undefined);
    let refuse: (reason: Error) => void = () => undefined;
    stub({
      reportError,
      acceptReviewComments: () =>
        new Promise((_, reject) => {
          refuse = reject;
        }),
    });
    mount({ key: 'ready' });
    fireEvent.click(within(block()).getByRole('button', { name: 'Apply' }));
    cleanup();

    refuse(new Error('The folder is gone.'));

    await waitFor(() => expect(reportError).toHaveBeenCalledOnce());
  });
});
