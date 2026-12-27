// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../../store/storyHarness')).dbModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { brandId, type AgentId, type OpenQuestion } from '@goodboy/types';
import { aSession, aWorkspace } from '@goodboy/types/testing';
import { ToastProvider } from '../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { openQuestionFor } from '../../../../workspace/testing/sessionColumn';
import { useOpenQuestions } from '../useOpenQuestions';
import { PlainQuestion } from '.';

const session = aSession();
const workspace = aWorkspace();

const question: OpenQuestion = {
  ...openQuestionFor({ sessionId: session.id }),
  createdByAgentId: brandId<AgentId>({ value: 'agent-asker' }),
  isBlocking: true,
  suggestedAnswers: ['Each line', 'Only the total'],
};

type StoryState = ReturnType<StoryStore['getState']>;

const several: OpenQuestion = {
  ...question,
  selectMode: 'many',
  suggestedAnswers: ['Each line', 'Only the total', 'The tax', 'The refund'],
};

let store: StoryStore;

const sendQuestionAsMessage = vi.fn<StoryState['sendQuestionAsMessage']>(async () => true);

const sentTexts = (): ReadonlyArray<string> =>
  sendQuestionAsMessage.mock.calls.map(([{ text }]) => text);

const heldTexts = (): ReadonlyArray<string> =>
  store.getState().heldAnswers.map((entry) => entry.answer);

type ShowParams = {
  readonly shown?: OpenQuestion;
};

const show = ({ shown = question }: ShowParams = {}): void => {
  render(
    <ToastProvider>
      <PlainQuestion
        sessionId={session.id}
        question={shown}
        isGone={false}
        headingLevel={3}
        onDismiss={() => undefined}
        onSent={() => undefined}
        onLeave={() => undefined}
      />
    </ToastProvider>,
  );
};

const press = (name: string): Promise<void> =>
  userEvent.click(screen.getByRole('button', { name }));

const ownWords = (): HTMLElement => screen.getByRole('textbox', { name: 'Your own answer' });

const undo = (): Promise<void> =>
  act(async () => void (await store.getState().undoLastOperation({})));

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useOpenQuestions.setState({ drafts: {} });
  sendQuestionAsMessage.mockClear();
  store.setState({
    workspaces: [workspace],
    currentWorkspaceId: workspace.id,
    sessions: [session],
    sessionOpenQuestions: { [session.id]: [question] },
    answerOpenQuestions: vi.fn(async () => undefined),
    sendQuestionAsMessage,
  });
});

afterEach(async () => {
  cleanup();
  await store.getState().settleHeldAnswers();
});

describe('an answer taken back with Undo', () => {
  it('is not in the message sent after it', async () => {
    show();
    await press('Each line');
    expect(heldTexts()).toEqual(['Each line']);
    await undo();
    expect(heldTexts()).toEqual([]);

    await userEvent.type(ownWords(), 'Ask Robin');
    await press('Send as message');

    await waitFor(() => expect(sentTexts()).toEqual(['Ask Robin']));
  });

  it('is not shown as an answer that waits to be sent', async () => {
    show();
    await press('Each line');
    await undo();

    expect(screen.queryByText(/You picked/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Send as message' })).toBeNull();
  });

  it('leaves the words you had written, and they go out alone', async () => {
    show();
    await userEvent.type(ownWords(), 'Ask Robin');
    await press('Each line');
    await undo();

    expect(ownWords()).toHaveProperty('value', 'Ask Robin');
    await press('Send as message');

    await waitFor(() => expect(sentTexts()).toEqual(['Ask Robin']));
  });
});

describe('several answers taken back with Undo', () => {
  const ticked = (): ReadonlyArray<string> =>
    several.suggestedAnswers.filter(
      (name) => screen.getByRole('checkbox', { name }).getAttribute('aria-checked') === 'true',
    );
  const tick = (name: string): Promise<void> =>
    userEvent.click(screen.getByRole('checkbox', { name }));
  const answerAndUndo = async (): Promise<void> => {
    show({ shown: several });
    await tick('Each line');
    await tick('The tax');
    await userEvent.click(screen.getByRole('button', { name: /^Answer/ }));
    expect(heldTexts()).toEqual(['Each line, The tax']);
    await undo();
    expect(heldTexts()).toEqual([]);
  };

  it('are ticked again, so you change one of them and answer', async () => {
    await answerAndUndo();
    expect(ticked()).toEqual(['Each line', 'The tax']);

    await tick('The tax');
    await tick('The refund');
    await userEvent.click(screen.getByRole('button', { name: /^Answer/ }));

    expect(heldTexts()).toEqual(['Each line, The refund']);
  });

  it('do not travel with a message of your own words', async () => {
    await answerAndUndo();
    expect(screen.queryByRole('button', { name: 'Send as message' })).toBeNull();

    await userEvent.type(ownWords(), 'Ask Robin');
    await press('Send as message');

    await waitFor(() => expect(sentTexts()).toEqual(['Ask Robin']));
  });

  it('travel with a message again once you change them', async () => {
    await answerAndUndo();

    await tick('The refund');
    await press('Send as message');

    await waitFor(() => expect(sentTexts()).toEqual(['Each line, The tax, The refund']));
  });
});

describe('an answer picked before and never sent', () => {
  it('is named under the answers, and your own words go out without it', async () => {
    useOpenQuestions.getState().toggleSuggestion(question.id, 'Each line', 'one');
    show();
    screen.getByText('You picked "Each line" before. It hasn\'t been sent.');

    await userEvent.type(ownWords(), 'Ask Robin');
    await press('Send as message');

    await waitFor(() => expect(sentTexts()).toEqual(['Ask Robin']));
  });
});
