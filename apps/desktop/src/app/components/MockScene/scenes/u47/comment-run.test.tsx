// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ToastProvider } from '../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { captureLocation } from '../../../../../store/slices/navigation/captureLocation';
import { clearSceneInvoke, sceneInvoke } from '../../../../../test/sceneInvoke';
import { U47_COMMENT_RUN_SCENES } from './comment-run';
import { CommentRunPageScene } from './CommentRunPageScene';
import { NOTE_IDS } from '../resolveNotesSeed';
import { AUTO_SESSION } from '../u24/autoSceneSeed';

const SETTLE_MS = 2_000;

type MountParams = {
  readonly name: keyof typeof U47_COMMENT_RUN_SCENES;
};

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
  await import('../../../../../features/resolve/components/ReviewCommentDrawer/RunCommentDrawer');
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation((command, args) =>
    sceneInvoke({ command: String(command), args }),
  );
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  vi.restoreAllMocks();
  clearSceneInvoke();
});

const settle = async (): Promise<void> => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(SETTLE_MS);
  });
};

const mount = async ({ name }: MountParams): Promise<HTMLElement> => {
  const Scene = U47_COMMENT_RUN_SCENES[name];
  const { container } = render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
  await settle();
  expect(screen.queryByText('Something went wrong')).toBeNull();
  return container;
};

const originLine = (): HTMLElement => {
  const line = document.querySelector<HTMLElement>('[data-comment-run-origin]');
  if (line === null) {
    throw new Error('no origin line');
  }
  return line;
};

const placeNow = (): string =>
  JSON.stringify(captureLocation({ state: useAppStore.getState() }).place);

describe('the origin line of a run from comments', () => {
  it('u47-comment-run-working-page draws no section above the chat and one line in the head meta', async () => {
    const container = await mount({ name: 'u47-comment-run-working-page' });
    const head = container.querySelector<HTMLElement>('[data-session-head]');

    expect(container.querySelector('[data-comment-run-sources]')).toBeNull();
    expect(screen.queryByText(/^From \d comments?$/)).toBeNull();
    const line = originLine();
    expect(head?.contains(line)).toBe(true);
    expect(line.closest('[data-slot="pane-meta"]')).not.toBeNull();
    expect(line.textContent).toBe('3 comments·2 open');
    expect(line.getAttribute('aria-label')).toBe('3 review comments, 2 open. Show comments');
  });

  it('u47-comment-run-origin-one reads Your note, the file and line, Open, the full path in its tooltip', async () => {
    await mount({ name: 'u47-comment-run-origin-one' });
    const line = originLine();

    expect(line.textContent).toBe('Your noteidempotency.ts:24·Open');
    expect(line.getAttribute('title')).toBe('From comment src/webhooks/idempotency.ts:24');
    expect(line.getAttribute('aria-expanded')).toBe('false');
  });

  it('opens the comment drawer from the line and keeps the place, then Escape returns focus to the line', async () => {
    await mount({ name: 'u47-comment-run-origin-one-light' });
    const before = placeNow();

    fireEvent.click(originLine());
    await settle();

    expect(placeNow()).toBe(before);
    expect(useAppStore.getState().drawer?.kind).toBe('conversation');
    const drawer = document.querySelector<HTMLElement>('[data-lead-comment-drawer]');
    expect(drawer).not.toBeNull();
    expect(originLine().getAttribute('aria-expanded')).toBe('true');

    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    await settle();

    expect(useAppStore.getState().drawer).toBeNull();
    expect(document.activeElement).toBe(originLine());
  });

  it('u47-comment-run-origin-drawer opens on the first of three and steps with J', async () => {
    await mount({ name: 'u47-comment-run-origin-drawer' });
    const drawer = document.querySelector<HTMLElement>('[data-lead-comment-drawer]');
    if (drawer === null) {
      throw new Error('no drawer');
    }

    within(drawer).getByText('· 1 of 3');
    within(drawer).getByText(/^Cap the backoff at 30 seconds/);

    fireEvent.keyDown(drawer.querySelector('section') ?? drawer, { key: 'j', code: 'KeyJ' });
    await settle();

    const stepped = document.querySelector<HTMLElement>('[data-lead-comment-drawer]');
    within(stepped ?? document.body).getByText('· 2 of 3');
    within(stepped ?? document.body).getByText(/^The idempotency key should include/);
  });

  it('u47-comment-run-origin-drawer-light renders the drawer beside the page with no error', async () => {
    await mount({ name: 'u47-comment-run-origin-drawer-light' });

    expect(document.querySelector('[data-lead-comment-drawer]')).not.toBeNull();
    expect(document.querySelector('[data-lead-page]')).not.toBeNull();
  });
});

type MarkParams = {
  readonly isResolved: boolean;
};

const markNote = ({ isResolved }: MarkParams): void =>
  useAppStore.setState((state) => ({
    diffComments: {
      ...state.diffComments,
      [AUTO_SESSION.id]: (state.diffComments[AUTO_SESSION.id] ?? []).map((note) =>
        note.id === NOTE_IDS.open ? { ...note, status: isResolved ? 'resolved' : 'open' } : note,
      ),
    },
    sessionResolveQueueItems: {
      ...state.sessionResolveQueueItems,
      [AUTO_SESSION.id]: (state.sessionResolveQueueItems[AUTO_SESSION.id] ?? []).map((entry) =>
        entry.thread.diffCommentId === NOTE_IDS.open
          ? {
              ...entry,
              thread: {
                ...entry.thread,
                state: isResolved ? 'closed' : 'open',
                stage: isResolved ? 'resolved' : 'new',
              },
            }
          : entry,
      ),
    },
  }));

const mountFinished = async (): Promise<HTMLElement> => {
  render(
    <ToastProvider>
      <CommentRunPageScene theme="dark" count={1} isDrawerOpen state="done" />
    </ToastProvider>,
  );
  await settle();
  const drawer = document.querySelector<HTMLElement>('[data-lead-comment-drawer]');
  if (drawer === null) {
    throw new Error('no drawer');
  }
  return drawer;
};

const stateWord = (): string | null =>
  originLine().querySelector('[data-origin-state]')?.textContent ?? null;

describe('resolving the comment of a run from its drawer on the Lead page', () => {
  it('flips the line to Resolved only after the note is saved, and Reopen puts it back', async () => {
    let answerHost: () => void = () => undefined;
    const hostAnswer = new Promise<void>((resolve) => {
      answerHost = resolve;
    });
    const closeResolvedNote = vi.fn(async () => {
      await hostAnswer;
      markNote({ isResolved: true });
    });
    const reopenDiffComment = vi.fn(async () => {
      markNote({ isResolved: false });
    });
    useAppStore.setState({ closeResolvedNote, reopenDiffComment });
    const drawer = await mountFinished();

    fireEvent.click(within(drawer).getByRole('button', { name: /^Resolve note/ }));
    await settle();

    expect(closeResolvedNote).toHaveBeenCalledOnce();
    expect(stateWord()).toBe('Open');

    await act(async () => {
      answerHost();
      await vi.advanceTimersByTimeAsync(SETTLE_MS);
    });

    expect(stateWord()).toBe('Resolved');
    expect(originLine().getAttribute('aria-label')).toBe(
      'Your note on idempotency.ts:24, resolved. Show note',
    );

    fireEvent.click(within(drawer).getByRole('button', { name: /^Reopen/ }));
    await settle();

    expect(reopenDiffComment).toHaveBeenCalledWith(AUTO_SESSION.id, NOTE_IDS.open);
    expect(stateWord()).toBe('Open');
  });

  it('keeps the line Open and says why when saving the note fails', async () => {
    const closeResolvedNote = vi.fn(async () => {
      throw new Error('The note could not be saved. Try again.');
    });
    useAppStore.setState({ closeResolvedNote });
    const drawer = await mountFinished();

    fireEvent.click(within(drawer).getByRole('button', { name: /^Resolve note/ }));
    await settle();

    expect(closeResolvedNote).toHaveBeenCalledOnce();
    expect(stateWord()).toBe('Open');
    within(drawer).getByText(/The note could not be saved\. Try again\./);
  });
});
