// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../capture/components/NotesPanel', () => new Promise<never>(() => undefined));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { brandId, type IsoDateTime, type OpenQuestion, type OpenQuestionId } from '@goodboy/types';
import { aSession, aWorkspace } from '@goodboy/types/testing';
import { PenButton } from '../../../../app/components/AppTopBar/PenButton';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import type { ActionCardActions } from '../../central/next/useActionCardActions';
import { IDLE_HOLD } from '../../testing/idleHold';
import { useOpenQuestions } from '../../../context/components/QuestionsTab/useOpenQuestions';
import { NeedsYouSection } from './NeedsYouSection';
import { needsYouItemsOf } from './needsYouItemsOf';

const session = aSession();
const workspace = aWorkspace();

const question: OpenQuestion = {
  id: brandId<OpenQuestionId>({ value: 'oq-queue' }),
  sessionId: session.id,
  text: 'Which queue does the refund use?',
  suggestedAnswers: ['payments-api', 'notify-relay'],
  isBlocking: false,
  userAnswer: null,
  status: 'open',
  createdAt: brandId<IsoDateTime>({ value: '2026-10-30T09:00:00.000Z' }),
};

const NO_ACTIONS = {
  main: null,
  second: null,
  failure: null,
  isBusy: false,
  agentKind: null,
  menu: null,
  foldedTarget: null,
};

const actionsFor: ActionCardActions['actionsFor'] = () => NO_ACTIONS;

type PageProps = {
  readonly questions: ReadonlyArray<OpenQuestion>;
};

const Page = ({ questions }: PageProps) => (
  <div data-scroll-viewport="">
    <PenButton />
    <NeedsYouSection
      sessionId={session.id}
      slots={needsYouItemsOf({
        moves: [],
        questions,
        permission: null,
        leadWaits: [],
        browserAsk: null,
      }).map((item) => ({ item, isGone: false }))}
      mode="free"
      noteById={new Map()}
      actionsFor={actionsFor}
      kickerById={new Map()}
      isMovePrimary
      hold={IDLE_HOLD}
    />
    <input aria-label="Search" />
    <button type="button" aria-expanded={false}>
      Filters
    </button>
  </div>
);

let store: StoryStore;

const heldTexts = (): ReadonlyArray<string> =>
  store.getState().heldAnswers.map((entry) => entry.answer);

const later = (): void => {
  const now = performance.now();
  vi.spyOn(performance, 'now').mockReturnValue(now + 900);
};

const askUnderThePanel = async (): Promise<HTMLElement> => {
  const page = render(<Page questions={[]} />);
  const opener = screen.getByRole('button', { name: /^Notes/ });
  await userEvent.click(opener);
  expect(store.getState().notesPanel.isOpen).toBe(true);
  act(() => store.setState({ sessionOpenQuestions: { [session.id]: [question] } }));
  page.rerender(<Page questions={[question]} />);
  expect(document.querySelector('[data-question-turn]')).not.toBeNull();
  later();
  return opener;
};

const panelGone = (): Promise<void> =>
  waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull());

const closeWithEscape = async (): Promise<void> => {
  await userEvent.keyboard('{Escape}');
  await panelGone();
  const opener = screen.getByRole('button', { name: /^Notes/ });
  await waitFor(() => expect(document.activeElement).toBe(opener));
};

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useOpenQuestions.setState({ drafts: {} });
  store.setState({
    workspaces: [workspace],
    currentWorkspaceId: workspace.id,
    sessions: [session],
    answerOpenQuestions: vi.fn(async () => undefined),
  });
});

afterEach(async () => {
  cleanup();
  await store.getState().settleHeldAnswers();
  vi.restoreAllMocks();
});

describe('a question that came to the Overview while a panel was open', () => {
  it('takes no focus and no number under the panel', async () => {
    await askUnderThePanel();
    expect(document.activeElement?.closest('[data-question-turn]') ?? null).toBeNull();

    await userEvent.keyboard('2');

    expect(heldTexts()).toEqual([]);
  });

  it('hears the numbers once it closed, and Esc still gives the focus to the opener', async () => {
    const opener = await askUnderThePanel();
    await closeWithEscape();
    expect(document.activeElement).toBe(opener);
    later();

    await userEvent.keyboard('2');

    expect(heldTexts()).toEqual(['notify-relay']);
    expect(document.activeElement).toBe(opener);
  });

  it('leaves Enter to the opener', async () => {
    await askUnderThePanel();
    await closeWithEscape();
    later();

    await userEvent.keyboard('{Enter}');

    expect(store.getState().notesPanel.isOpen).toBe(true);
    expect(heldTexts()).toEqual([]);
  });

  it('hears them with the focus on nothing after a press beside the panel', async () => {
    await askUnderThePanel();
    await userEvent.click(document.body);
    await panelGone();
    expect(document.activeElement).toBe(document.body);
    later();

    await userEvent.keyboard('2');

    expect(heldTexts()).toEqual(['notify-relay']);
  });

  it('waits as long as for a question that just arrived', async () => {
    await askUnderThePanel();
    await closeWithEscape();

    await userEvent.keyboard('2');

    expect(heldTexts()).toEqual([]);
  });

  it('takes nothing from a text field', async () => {
    await askUnderThePanel();
    await closeWithEscape();
    act(() => screen.getByRole('textbox', { name: 'Search' }).focus());
    later();

    await userEvent.keyboard('2');

    expect(heldTexts()).toEqual([]);
  });

  it('takes nothing from a control the person moved to', async () => {
    await askUnderThePanel();
    await closeWithEscape();
    const filters = screen.getByRole('button', { name: 'Filters' });
    while (document.activeElement !== filters) {
      await userEvent.tab();
    }
    later();

    await userEvent.keyboard('2');

    expect(heldTexts()).toEqual([]);
  });

  it('takes nothing from the page after a press that closed no panel', async () => {
    await askUnderThePanel();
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
