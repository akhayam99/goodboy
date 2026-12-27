// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);
vi.mock('../../../capture/components/NotesPanel', () => new Promise<never>(() => undefined));

import { useRef, useState } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { brandId, type AgentId, type OpenQuestion, type OpenQuestionId } from '@goodboy/types';
import { aSession, aWorkspace, anAgent } from '@goodboy/types/testing';
import { PenButton } from '../../../../app/components/AppTopBar/PenButton';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { useAnnouncementStore } from '../../../../shared/lib/announcer';
import { saidDecisions } from '../../../decisions/saidDecisions';
import { useOpenQuestions } from '../../../context/components/QuestionsTab/useOpenQuestions';
import { DecisionScope, useDecisionOffscreen } from '../../../decisions/decisionSurfaces';
import { openQuestionFor } from '../../../workspace/testing/sessionColumn';
import { useComposerKeys } from '../ChatInput/hooks/useComposerKeys';
import { useConversationDecisions } from './useConversationDecisions';

const session = aSession();
const workspace = aWorkspace();
const ASKER = brandId<AgentId>({ value: 'agent-asker' });
const OTHER_ASKER = brandId<AgentId>({ value: 'agent-other' });

const question: OpenQuestion = {
  ...openQuestionFor({ sessionId: session.id }),
  createdByAgentId: ASKER,
  suggestedAnswers: ['Each line', 'Only the total'],
};

const Composer = () => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [text, setText] = useState('');
  const onKeyDown = useComposerKeys({
    wrapperRef,
    isEmpty: text === '',
    isPopoverOpen: false,
    onEscape: () => false,
    setValue: setText,
  });
  return (
    <div ref={wrapperRef}>
      <textarea
        aria-label="Message the agent"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={onKeyDown}
      />
    </div>
  );
};

const NO_GIVEN: Parameters<typeof useConversationDecisions>[0]['given'] = [];

type ChatProps = {
  readonly agentId?: AgentId;
  readonly hasPen?: boolean;
};

const Chat = ({ agentId = ASKER, hasPen = true }: ChatProps) => {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const { desk, list, insertions } = useConversationDecisions({
    sessionId: session.id,
    agentId,
    isAskInChat: true,
    given: NO_GIVEN,
    insertions: undefined,
  });
  useDecisionOffscreen({ desk, scrollerRef });
  return (
    <DecisionScope desk={desk} list={list}>
      {hasPen ? <PenButton /> : null}
      <div ref={scrollerRef}>
        {(insertions ?? []).map(({ key, node }) => (
          <div key={key}>{typeof node === 'function' ? null : node}</div>
        ))}
      </div>
      <Composer />
    </DecisionScope>
  );
};

let store: StoryStore;

const heldTexts = (): ReadonlyArray<string> =>
  store.getState().heldAnswers.map((entry) => entry.answer);

const later = (): void => {
  const now = performance.now();
  vi.spyOn(performance, 'now').mockReturnValue(now + 900);
};

const composer = (): HTMLTextAreaElement =>
  screen.getByRole('textbox', { name: 'Message the agent' });

const ask = (): void =>
  act(() => store.setState({ sessionOpenQuestions: { [session.id]: [question] } }));

const show = (): void => {
  render(
    <ToastProvider>
      <Chat />
    </ToastProvider>,
  );
};

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  saidDecisions.reset();
  useOpenQuestions.setState({ drafts: {} });
  store.setState({
    workspaces: [workspace],
    currentWorkspaceId: workspace.id,
    sessions: [session],
    sessionPhaseRuns: { [session.id]: [anAgent({ id: ASKER, sessionId: session.id })] },
    answerOpenQuestions: vi.fn(async () => undefined),
  });
});

afterEach(async () => {
  cleanup();
  await store.getState().settleHeldAnswers();
  vi.restoreAllMocks();
});

describe('a question that arrives in a chat', () => {
  it('is said aloud once, with who asks and how many choices it has', () => {
    show();
    ask();

    expect(useAnnouncementStore.getState().message).toBe(
      `The Generalist asks: ${question.text} 2 choices.`,
    );
    const { sequence } = useAnnouncementStore.getState();
    ask();
    expect(useAnnouncementStore.getState().sequence).toBe(sequence);
  });
});

describe('the numbers in a chat with a question', () => {
  it('are text in the composer, empty or not, and the question never takes its focus', async () => {
    show();
    await userEvent.click(composer());
    ask();
    later();
    expect(document.activeElement).toBe(composer());

    await userEvent.keyboard('2 tickets for Robin');

    expect(heldTexts()).toEqual([]);
    expect(composer().value).toBe('2 tickets for Robin');
  });

  it('answer once the focus is on the question', async () => {
    show();
    ask();
    later();
    act(() => screen.getByRole('button', { name: 'Each line' }).focus());

    await userEvent.keyboard('2');

    expect(heldTexts()).toEqual(['Only the total']);
  });

  it('answer nothing while a message waits half written in the composer', async () => {
    show();
    await userEvent.type(composer(), 'Before you round');
    ask();
    later();
    act(() => screen.getByRole('button', { name: 'Each line' }).focus());

    await userEvent.keyboard('2');

    expect(heldTexts()).toEqual([]);
  });

  it('answer after a panel closes, as on Home', async () => {
    show();
    await userEvent.click(screen.getByRole('button', { name: /^Notes/ }));
    ask();
    later();
    await userEvent.keyboard('2');
    expect(heldTexts()).toEqual([]);
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull());
    later();

    await userEvent.keyboard('2');

    expect(heldTexts()).toEqual(['Only the total']);
  });

  it('answer neither of two chats side by side after a panel closes', async () => {
    const month: OpenQuestion = {
      ...question,
      id: brandId<OpenQuestionId>({ value: 'question-month' }),
      createdByAgentId: OTHER_ASKER,
      text: 'And from which month?',
      suggestedAnswers: ['January', 'June'],
    };
    render(
      <ToastProvider>
        <Chat />
        <Chat agentId={OTHER_ASKER} hasPen={false} />
      </ToastProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: /^Notes/ }));
    act(() => store.setState({ sessionOpenQuestions: { [session.id]: [question, month] } }));
    later();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull());
    later();

    await userEvent.keyboard('2');
    expect(heldTexts()).toEqual([]);

    act(() => screen.getByRole('button', { name: 'January' }).focus());
    await userEvent.keyboard('2');
    expect(heldTexts()).toEqual(['June']);
  });
});
