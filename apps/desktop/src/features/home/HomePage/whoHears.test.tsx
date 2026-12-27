// @vitest-environment happy-dom

const { listWorkspaceTrace } = vi.hoisted(() => ({
  listWorkspaceTrace: vi.fn(async (): Promise<ReadonlyArray<unknown>> => []),
}));

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../store/storyHarness')).dbModuleMock({ listWorkspaceTrace }),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

vi.mock('../../capture/components/NotesPanel', () => new Promise<never>(() => undefined));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import type { Session } from '@goodboy/types';
import { ToastProvider } from '../../../shared/components/Toast';
import { installFakeResizeObserver } from '../../../test/fakeResizeObserver';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import {
  harborline,
  ledgerCore,
  openQuestionFor,
  paymentsApi,
  seedColumn,
  sessionOf,
} from '../../workspace/testing/sessionColumn';
import { worktreeStatusOf } from '../../../test/worktreeStatusOf';
import { resolveSpokenArgs } from '../../commands/resolve/resolveSpokenArgs';
import type { AnyVoiceCommand } from '../../commands/voiceCommand';
import { useOpenQuestions } from '../../context/components/QuestionsTab/useOpenQuestions';
import userEvent from '@testing-library/user-event';
import { PenButton } from '../../../app/components/AppTopBar/PenButton';
import { VoiceCardHost } from '../../voice/components/VoiceCard/VoiceCardHost';
import { HomePage } from './index';

const WAIT = { timeout: 5_000 };

const ROUND = 'Round each line, or the total?';

const KEEP = 'Keep it for how long?';

const older = sessionOf({ goal: 'Correct the payment rounding' });
const newer = sessionOf({ goal: 'Keep the audit log for the accountants' });

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;

type AskParams = {
  readonly session: Session;
  readonly text: string;
  readonly day: string;
  readonly answers: ReadonlyArray<string>;
};

const ask = ({ session, text, day, answers }: AskParams): void => {
  const question = openQuestionFor({ sessionId: session.id });
  store.setState((state) => ({
    sessionOpenQuestions: {
      ...state.sessionOpenQuestions,
      [session.id]: [
        {
          ...question,
          text,
          createdAt: question.createdAt.replace('2026-10-05', day),
          suggestedAnswers: answers,
        },
      ],
    },
  }));
};

type SayParams = {
  readonly text: string;
  readonly isOpenMic?: boolean;
  readonly startedAtMs?: number;
  readonly source?: 'voice' | 'typed';
};

const understand = vi.fn(async () => null);

const say = async ({
  text,
  isOpenMic = false,
  startedAtMs = Date.now(),
  source = 'voice',
}: SayParams): Promise<void> => {
  await act(async () => {
    if (source === 'voice') {
      store.getState().voiceListen({ captureId: 'capture-1', startedAtMs });
    }
    await store.getState().submitUtterance({
      text,
      language: 'en',
      source,
      isOpenMic,
      ports: {
        ...voiceTestKit({ store, extra: commandMap }).ports,
        resolveArgs: resolveSpokenArgs,
        understand,
      },
    });
  });
};

const mountHome = async (): Promise<void> => {
  render(
    <ToastProvider>
      <HomePage workspaceId={harborline.id} />
    </ToastProvider>,
  );
  await screen.findByRole('group', { name: ROUND }, WAIT);
  const shownAt = performance.now();
  vi.spyOn(performance, 'now').mockReturnValue(shownAt + 900);
};

const heldTexts = (): ReadonlyArray<string> =>
  store.getState().heldAnswers.map((entry) => entry.answer);

const pendingOf = () => store.getState().voicePlan?.steps[0]?.pending ?? null;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('../../commands/map/commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  installFakeResizeObserver();
  await resetStoryStore();
  stubStoryInvoke({
    worktree_status: () => worktreeStatusOf({}),
    gh_run: () => ({ stdout: 'harborline/ledger-core', stderr: '', exitCode: 0 }),
  });
  useOpenQuestions.setState({ staged: [], drafts: {} });
  understand.mockClear();
  seedColumn({
    store,
    sessions: [older, newer],
    mounts: [
      [older, paymentsApi],
      [newer, ledgerCore],
    ],
  });
  store.setState({
    currentWorkspaceId: harborline.id,
    boardReady: true,
    switchingToWorkspaceId: null,
    answerOpenQuestions: vi.fn(async () => undefined),
  });
  ask({
    session: older,
    text: ROUND,
    day: '2026-10-01',
    answers: ['Only the total', 'Each line', 'Each line and the total'],
  });
  ask({ session: newer, text: KEEP, day: '2026-10-03', answers: ['One year', 'Ten years'] });
});

afterEach(async () => {
  cleanup();
  await store.getState().settleHeldAnswers();
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('the notes panel open over Home', () => {
  it('takes no answer for the agent from words said to the open panel', async () => {
    await mountHome();
    act(() => store.getState().openNotes({}));

    await say({ text: 'the second one' });

    expect(heldTexts()).toEqual([]);
  });

  it('sends no answer from a note that starts with a number while the panel still loads', async () => {
    await mountHome();
    render(<PenButton />);
    const card = screen.getByRole('group', { name: ROUND });
    act(() => card.focus());
    act(() => store.getState().openNotes({}));
    expect(screen.queryByRole('textbox', { name: 'Write a note, or find one' })).toBeNull();

    await userEvent.keyboard('2 tickets for Robin');

    expect(heldTexts()).toEqual([]);
  });

  it('leaves the focus alone when an agent asks under the panel', async () => {
    store.setState({ sessionOpenQuestions: {} });
    render(
      <ToastProvider>
        <HomePage workspaceId={harborline.id} />
        <PenButton />
      </ToastProvider>,
    );
    await waitFor(() => expect(document.querySelector('[data-home-start]')).not.toBeNull(), WAIT);
    act(() => store.getState().openNotes({}));
    act(() => {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    });

    act(() =>
      ask({
        session: older,
        text: ROUND,
        day: '2026-10-01',
        answers: ['Only the total', 'Each line'],
      }),
    );
    const card = await screen.findByRole('group', { name: ROUND }, WAIT);
    const shownAt = performance.now();
    vi.spyOn(performance, 'now').mockReturnValue(shownAt + 900);
    await userEvent.keyboard('1');

    expect({ hasFocus: card === document.activeElement, sent: heldTexts() }).toEqual({
      hasFocus: false,
      sent: [],
    });
  });
});

describe('any other overlay over Home', () => {
  it('keeps the numbers and the voice from the agent behind it', async () => {
    await mountHome();
    const card = screen.getByRole('group', { name: ROUND });
    render(<div role="dialog" aria-label="Workspace" />);
    act(() => card.focus());

    await userEvent.keyboard('2');
    await say({ text: 'the second one' });

    expect(heldTexts()).toEqual([]);
  });

  it('gives them back once it is closed', async () => {
    await mountHome();
    const overlay = render(<div role="dialog" aria-label="Workspace" />);
    overlay.unmount();
    act(() => screen.getByRole('group', { name: ROUND }).focus());

    await userEvent.keyboard('2');

    expect(heldTexts()).toEqual(['Each line']);
  });
});

describe('a request that came while a panel was open', () => {
  const askBelow = (): void =>
    ask({
      session: older,
      text: ROUND,
      day: '2026-10-01',
      answers: ['Only the total', 'Each line'],
    });

  const later = (): void => {
    const now = performance.now();
    vi.spyOn(performance, 'now').mockReturnValue(now + 900);
  };

  const mountWithPanel = async (): Promise<HTMLElement> => {
    store.setState({ sessionOpenQuestions: {} });
    render(
      <ToastProvider>
        <HomePage workspaceId={harborline.id} />
        <PenButton />
        <input aria-label="Search" />
        <button type="button" aria-expanded={false}>
          Filters
        </button>
      </ToastProvider>,
    );
    await waitFor(() => expect(document.querySelector('[data-home-start]')).not.toBeNull(), WAIT);
    const opener = screen.getByRole('button', { name: /^Notes/ });
    await userEvent.click(opener);
    expect(store.getState().notesPanel.isOpen).toBe(true);
    act(askBelow);
    await screen.findByRole('group', { name: ROUND }, WAIT);
    later();
    return opener;
  };

  const closeWithEscape = async (): Promise<void> => {
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull());
    expect(store.getState().notesPanel.isOpen).toBe(false);
  };

  it('hears the numbers once it closed, and Esc still gives the focus to the opener', async () => {
    const opener = await mountWithPanel();
    await closeWithEscape();
    expect(document.activeElement).toBe(opener);
    later();

    await userEvent.keyboard('2');

    expect(heldTexts()).toEqual(['Each line']);
    expect(document.activeElement).toBe(opener);
  });

  it('leaves Enter to the opener', async () => {
    await mountWithPanel();
    await closeWithEscape();
    later();

    await userEvent.keyboard('{Enter}');

    expect(store.getState().notesPanel.isOpen).toBe(true);
    expect(heldTexts()).toEqual([]);
  });

  it('hears them with the focus on nothing after a press beside the panel', async () => {
    await mountWithPanel();
    await userEvent.click(document.body);
    await waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull());
    expect(document.activeElement).toBe(document.body);
    later();

    await userEvent.keyboard('2');

    expect(heldTexts()).toEqual(['Each line']);
  });

  it('waits as long as for a request that just arrived', async () => {
    await mountWithPanel();
    await closeWithEscape();

    await userEvent.keyboard('2');

    expect(heldTexts()).toEqual([]);
  });

  it('takes nothing from a text field', async () => {
    await mountWithPanel();
    await closeWithEscape();
    act(() => screen.getByRole('textbox', { name: 'Search' }).focus());
    later();

    await userEvent.keyboard('2');

    expect(heldTexts()).toEqual([]);
  });

  it('takes nothing from a control the person moved to', async () => {
    await mountWithPanel();
    await closeWithEscape();
    await userEvent.tab();
    await userEvent.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Filters' }));
    later();

    await userEvent.keyboard('2');

    expect(heldTexts()).toEqual([]);
  });

  it('takes nothing from the page after a press that closed no panel', async () => {
    await mountWithPanel();
    await closeWithEscape();
    await userEvent.click(document.body);
    act(() => {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    });
    later();

    await userEvent.keyboard('2');

    expect(heldTexts()).toEqual([]);
  });
});

describe('a question of Fido over a question of an agent', () => {
  it('gives the number key to Fido, which is the one that asks now', async () => {
    await mountHome();
    render(<VoiceCardHost />);
    await act(async () => {
      await store.getState().startPlan({
        utterance: 'open the session',
        source: 'voice',
        steps: [{ commandId: 'session.open', args: { session: 'that session' } }],
        ports: {
          ...voiceTestKit({ store, extra: commandMap }).ports,
          resolveArgs: async () => ({
            kind: 'clarify',
            argName: 'session',
            question: 'Which session?',
            candidates: [
              { label: older.goal, value: older.id, detail: null },
              { label: newer.goal, value: newer.id, detail: null },
            ],
          }),
        },
      });
    });
    expect(pendingOf()?.kind).toBe('clarify');
    await screen.findByText('Which session?', {}, WAIT);
    const pickCandidate = vi.fn(async () => undefined);
    store.setState({ pickCandidate });
    act(() => screen.getByRole('group', { name: ROUND }).focus());
    await userEvent.keyboard('2');

    expect(heldTexts()).toEqual([]);
    expect(pickCandidate).toHaveBeenCalledWith(expect.objectContaining({ candidateIndex: 1 }));
  });
});

describe('a yes Fido waits for on Home', () => {
  it('comes with Enter, the key its card shows', async () => {
    await mountHome();
    render(<VoiceCardHost />);
    await act(async () => {
      await store.getState().startPlan({
        utterance: 'only the total',
        source: 'typed',
        steps: [{ commandId: 'home.answer', args: { number: 1 } }],
        ports: {
          ...voiceTestKit({ store, extra: commandMap }).ports,
          resolveArgs: resolveSpokenArgs,
        },
      });
    });
    await screen.findByRole('button', { name: /^Answer/ }, WAIT);
    expect(document.activeElement).toBe(screen.getByRole('group', { name: ROUND }));

    await userEvent.keyboard('{Enter}');

    expect(heldTexts()).toEqual(['Only the total']);
  });
});
