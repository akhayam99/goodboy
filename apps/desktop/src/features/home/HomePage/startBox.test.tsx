// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ToastProvider } from '../../../shared/components/Toast';
import { installFakeResizeObserver } from '../../../test/fakeResizeObserver';
import { worktreeStatusOf } from '../../../test/worktreeStatusOf';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import { SessionKickoff } from '../../session/startSurfaces';
import { dictateInto } from '../../voice/testing/dictateInto';
import { voiceTalkPort } from '../../voice/voiceTalkPort';
import {
  harborline,
  openQuestionFor,
  seedColumn,
  sessionOf,
} from '../../workspace/testing/sessionColumn';
import { HomePage } from './index';

const WAIT = { timeout: 5_000 };

const GOAL = 'Show the last day in the statement export';

const session = sessionOf({ goal: 'Rotate the signing secret' });

let store: StoryStore;

const mount = () =>
  render(
    <ToastProvider>
      <HomePage workspaceId={harborline.id} />
    </ToastProvider>,
  );

const region = (): Promise<HTMLElement> =>
  screen.findByRole('region', { name: 'Start the next thing' }, WAIT);

const boxOf = async (): Promise<HTMLTextAreaElement> =>
  within(await region()).getByRole<HTMLTextAreaElement>('textbox');

const isFormOpen = (): boolean => screen.queryByRole('button', { name: 'Start' }) !== null;

const open = async (): Promise<HTMLTextAreaElement> => {
  const box = await boxOf();
  act(() => box.focus());
  await waitFor(() => expect(isFormOpen()).toBe(true), WAIT);
  return box;
};

const leave = async (): Promise<void> => {
  const row = await screen.findByRole('button', { name: /^Open Rotate the signing secret/ }, WAIT);
  act(() => row.focus());
};

const askNow = (): void =>
  act(() =>
    store.setState({
      sessionOpenQuestions: { [session.id]: [openQuestionFor({ sessionId: session.id })] },
    }),
  );

const findRequest = () =>
  screen.findByRole('group', { name: 'Which retry window should the webhook use?' }, WAIT);

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  installFakeResizeObserver();
  await resetStoryStore();
  stubStoryInvoke({
    worktree_status: () => worktreeStatusOf({}),
    gh_run: () => ({ stdout: 'harborline/ledger-core', stderr: '', exitCode: 0 }),
  });
  store.setState({
    currentWorkspaceId: harborline.id,
    boardReady: true,
    switchingToWorkspaceId: null,
  });
  seedColumn({ store, sessions: [session] });
});

afterEach(() => {
  cleanup();
  voiceTalkPort.hold = null;
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('the start box of Home', () => {
  it('is one line with a microphone until you open it', async () => {
    mount();

    const box = await boxOf();
    expect(box.placeholder).toBe('Describe the next goal');
    expect(box.getAttribute('rows')).toBe('1');
    expect(
      within(await region())
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label')),
    ).toEqual(['Hold to dictate']);
    expect(isFormOpen()).toBe(false);
  });

  it('does not ask for the next goal before there is a first one', async () => {
    seedColumn({ store, sessions: [] });
    mount();

    expect((await boxOf()).placeholder).toBe('Describe the goal');
  });

  it('shows no microphone while macOS blocks it', async () => {
    store.setState({ voiceMic: 'blocked' });
    mount();
    await boxOf();
    expect(screen.queryByRole('button', { name: 'Hold to dictate' })).toBeNull();

    act(() => store.setState({ voiceMic: 'ready' }));

    screen.getByRole('button', { name: 'Hold to dictate' });
  });

  it('becomes the whole form in place, in the same field, and folds when left empty', async () => {
    mount();

    const box = await open();
    expect(await boxOf()).toBe(box);
    expect(screen.queryByRole('button', { name: 'Hold to dictate' })).toBeNull();
    await leave();

    await waitFor(() => expect(isFormOpen()).toBe(false), WAIT);
    expect(await boxOf()).toBe(box);
  });

  it('folds with Esc and gives the page its keys back', async () => {
    mount();
    const box = await open();

    fireEvent.keyDown(box, { key: 'Escape' });

    await waitFor(() => expect(isFormOpen()).toBe(false), WAIT);
    expect(document.activeElement?.hasAttribute('data-home-briefing')).toBe(true);
  });

  it('stays open with text, folds once emptied and left', async () => {
    mount();
    const box = await open();
    fireEvent.change(box, { target: { value: GOAL } });
    await leave();
    expect(isFormOpen()).toBe(true);
    expect(box.value).toBe(GOAL);

    act(() => box.focus());
    fireEvent.change(box, { target: { value: '' } });
    expect(isFormOpen()).toBe(true);
    await leave();

    await waitFor(() => expect(isFormOpen()).toBe(false), WAIT);
  });

  it('shares its draft with New session, both ways', async () => {
    const { unmount } = mount();
    fireEvent.change(await open(), { target: { value: GOAL } });
    unmount();

    const other = render(
      <ToastProvider>
        <SessionKickoff workspaceId={harborline.id} />
      </ToastProvider>,
    );
    expect((await screen.findByRole<HTMLTextAreaElement>('textbox', {}, WAIT)).value).toBe(GOAL);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: `${GOAL} of ledger-core` } });
    other.unmount();
    mount();

    expect((await boxOf()).value).toBe(`${GOAL} of ledger-core`);
    expect(isFormOpen()).toBe(true);
  });

  it('takes dictation into the slim box, and opens with the words', async () => {
    mount();
    const box = await boxOf();

    dictateInto({ element: box }).hear({ words: GOAL, isFinal: true });

    await waitFor(() => expect(box.value).toBe(GOAL), WAIT);
    expect(isFormOpen()).toBe(true);
  });

  it('listens while the microphone is held, with the cursor in the box', async () => {
    const hold = { press: vi.fn(), release: vi.fn(), abort: vi.fn() };
    hold.press.mockImplementation(() =>
      expect(document.activeElement?.hasAttribute('data-dictation-id')).toBe(true),
    );
    voiceTalkPort.hold = hold;
    mount();
    const box = await boxOf();

    fireEvent.mouseDown(screen.getByRole('button', { name: 'Hold to dictate' }), { button: 0 });
    expect(hold.press).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(box);
    expect(hold.release).not.toHaveBeenCalled();
    fireEvent.mouseUp(window);
    fireEvent.blur(window);

    expect(hold.release).toHaveBeenCalledTimes(1);
  });

  it('opens the box from the keyboard when nothing listens', async () => {
    mount();
    const box = await boxOf();

    fireEvent.click(screen.getByRole('button', { name: 'Hold to dictate' }));

    expect(document.activeElement).toBe(box);
    expect(isFormOpen()).toBe(true);
  });

  it('never takes the form away while you write, and shows the request once you leave', async () => {
    mount();
    const box = await open();
    fireEvent.change(box, { target: { value: GOAL } });

    askNow();
    await waitFor(
      () =>
        expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
          'One thing waits for you.',
        ),
      WAIT,
    );
    expect(box.isConnected).toBe(true);
    expect(document.activeElement).toBe(box);
    fireEvent.keyDown(box, { key: 'Escape' });

    await findRequest();
    expect(screen.queryByRole('region', { name: 'Start the next thing' })).toBeNull();
    expect(store.getState().sessionDrafts[harborline.id]?.workflowGoal).toBe(GOAL);
  });

  it('leaves the keys to the request when there is one', async () => {
    const answerOpenQuestions = vi.fn(async () => undefined);
    store.setState({
      answerOpenQuestions,
      sessionOpenQuestions: {
        [session.id]: [
          {
            ...openQuestionFor({ sessionId: session.id }),
            suggestedAnswers: ['One hour', 'A day'],
          },
        ],
      },
    });
    mount();
    const card = await findRequest();
    await waitFor(() => expect(card.hasAttribute('data-armed')).toBe(true), WAIT);
    await waitFor(() => expect(document.activeElement).toBe(card), WAIT);
    const shownAt = performance.now();
    vi.spyOn(performance, 'now').mockReturnValue(shownAt + 900);

    fireEvent.keyDown(card, { key: '2' });

    await waitFor(() => expect(store.getState().heldAnswers).toHaveLength(1), WAIT);
    await act(() => store.getState().settleHeldAnswers());
    expect(answerOpenQuestions).toHaveBeenCalledTimes(1);
  });
});
