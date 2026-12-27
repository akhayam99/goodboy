// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type OpenQuestion,
  type OpenQuestionId,
  type ProviderRunId,
  type TurnEvent,
} from '@goodboy/types';
import { aSession, anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../store/storyHarness';
import type { ConversationDecision } from '../../../../decisions/conversationDecision';
import { DecisionAsk, DecisionScope } from '../../../../decisions/decisionSurfaces';
import { useAnnouncementStore } from '../../../../../shared/lib/announcer';
import { saidDecisions } from '../../../../decisions/saidDecisions';
import { aDelegation, aView } from '../../../../auto/testing/autoViewFixtures';
import { useConversationDecisions } from '.';

const LEAD = brandId<AgentId>({ value: 'agent-lead' });
const TESTER = brandId<AgentId>({ value: 'agent-tester' });
const RUN = brandId<ProviderRunId>({ value: 'run-ask' });
const AT = brandId<IsoDateTime>({ value: '2026-11-06T10:00:00.000Z' });
const session = aSession({ goal: 'Reinstall dependencies in payments-api' });

const asking: TurnEvent = {
  kind: 'permission_request',
  runId: RUN,
  toolUseId: 'tool-1',
  toolName: 'Bash',
  input: { command: 'pnpm install' },
  at: AT,
};

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  saidDecisions.reset();
  useAnnouncementStore.setState({ message: '', sequence: 0 });
  useAppStore.setState({
    sessions: [session],
    sessionPhaseRuns: {
      [session.id]: [
        anAgent({ id: LEAD, kind: 'auto' }),
        anAgent({ id: TESTER, kind: 'tester', status: 'running' }),
      ],
    },
  });
});

afterEach(cleanup);

type StepParams = {
  readonly askedAtMs: number | null;
  readonly isBlocking?: boolean;
  readonly onAnswer?: () => void;
};

const stepOf = ({
  askedAtMs,
  isBlocking = false,
  onAnswer = () => undefined,
}: StepParams): ConversationDecision => ({
  id: 'next:1',
  askedAtMs,
  isBlocking,
  node: (
    <DecisionAsk
      id="next:1"
      asker="The Lead proposes"
      question="What comes next?"
      short="The next step waits for you"
      choices={[{ value: 'review', label: 'Start a reviewer' }]}
      preset="review"
      main={{ label: 'Continue', isBusy: false, isDisabled: false }}
      isKeyAllowed
      onAnswer={onAnswer}
    />
  ),
});

type ChatProps = {
  readonly given?: ReadonlyArray<ConversationDecision>;
  readonly isAskInChat?: boolean;
  readonly agentId?: AgentId;
};

const NONE: ReadonlyArray<ConversationDecision> = [];

const Chat = ({ given = NONE, isAskInChat = true, agentId = LEAD }: ChatProps) => {
  const { desk, list, insertions } = useConversationDecisions({
    sessionId: session.id,
    agentId,
    isAskInChat,
    given,
    insertions: undefined,
  });
  return (
    <DecisionScope desk={desk} list={list}>
      {(insertions ?? []).map((insertion) => (
        <div key={insertion.key} data-row={insertion.key} data-before={insertion.beforeMs}>
          {typeof insertion.node === 'function' ? null : insertion.node}
        </div>
      ))}
    </DecisionScope>
  );
};

const leadAsks = () =>
  useAppStore.setState({
    agentTurnState: { [LEAD]: { kind: 'blocked', runId: RUN, blockedAt: AT } },
    transcripts: { [LEAD]: [asking] },
  });

const openCards = () =>
  [...document.querySelectorAll('[role="group"][data-decision]')].map((card) =>
    card.getAttribute('aria-label'),
  );

describe('the decisions of a chat', () => {
  it('opens the oldest, shows the other as one line, and counts both from one list', () => {
    leadAsks();
    render(<Chat given={[stepOf({ askedAtMs: Date.parse(AT) + 1000 })]} />);

    expect(openCards()).toEqual(['Run this command?']);
    screen.getByText('1 of 2');
    fireEvent.click(screen.getByRole('button', { name: /What comes next\? waits after/ }));
    expect(openCards()).toEqual(['What comes next?']);
    screen.getByText('1 of 2');
  });

  it('opens the question you were sent to, though an older ask waits', () => {
    leadAsks();
    const question = {
      id: brandId<OpenQuestionId>({ value: 'oq-retry' }),
      sessionId: session.id,
      createdByAgentId: LEAD,
      text: 'How many attempts before it stops?',
      suggestedAnswers: ['Stop after 5'],
      isBlocking: false,
      userAnswer: null,
      status: 'open',
      createdAt: AT,
    } as const satisfies OpenQuestion;
    useAppStore.setState({ sessionOpenQuestions: { [session.id]: [question] } });
    render(<Chat />);
    expect(openCards()).toEqual(['Run this command?']);

    act(() => {
      useAppStore.getState().requestOpenQuestionScroll({ questionId: question.id, agentId: LEAD });
    });

    expect(openCards()).toEqual([]);
    screen.getByRole('article', { name: 'How many attempts before it stops?' });
  });

  it('puts what stops the whole run first, however late it came', () => {
    leadAsks();
    render(<Chat given={[stepOf({ askedAtMs: null, isBlocking: true })]} />);

    expect(openCards()).toEqual(['What comes next?']);
  });

  it('keeps each one at the time it was asked', () => {
    leadAsks();
    render(<Chat />);

    expect(
      document
        .querySelector('[data-row="decision:permission:tool-1"]')
        ?.getAttribute('data-before'),
    ).toBe(String(Date.parse(AT)));
  });

  it('folds an answer to one line at its place', () => {
    const { rerender } = render(<Chat given={[stepOf({ askedAtMs: 5 })]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    rerender(<Chat given={NONE} />);

    const line = document.querySelector('[data-decision-line="next:1"]');
    expect(line?.getAttribute('data-decision-state')).toBe('done');
    expect(line?.textContent).toBe('What comes next? Start a reviewer');
    expect(line?.closest('[data-row]')?.getAttribute('data-before')).toBe('5');
  });

  it('says it is not asked any more when another window answered', () => {
    const { rerender } = render(<Chat given={[stepOf({ askedAtMs: 5 })]} />);
    rerender(<Chat given={NONE} />);

    expect(document.querySelector('[data-decision-line="next:1"]')?.textContent).toBe(
      'What comes next? not asked any more',
    );
  });

  it('is read aloud once, not again on a poll', () => {
    const given = [stepOf({ askedAtMs: 5 })];
    const { rerender } = render(<Chat given={given} />);
    rerender(<Chat given={[...given]} />);

    expect(useAnnouncementStore.getState()).toMatchObject({
      message: 'The Lead proposes: What comes next? 1 choice.',
      sequence: 1,
    });
  });

  it('reads the transcript of a held agent with no row, so its ask reaches the end of the chat', async () => {
    const load = vi.fn(async () => undefined);
    const view = aView({
      delegations: [
        {
          ...aDelegation({ key: 'tester', role: 'tester', state: 'running' }),
          childAgentId: TESTER,
          isAdopted: true,
        },
      ],
    });
    useAppStore.setState({
      loadAgentTranscript: load,
      agentTurnState: { [TESTER]: { kind: 'blocked', runId: RUN, blockedAt: AT } },
      autoTreeViews: { [session.id]: [{ ...view, tree: { ...view.tree, rootAgentId: LEAD } }] },
    });
    render(<Chat />);

    await waitFor(() =>
      expect(load).toHaveBeenCalledWith(session.id, TESTER, { isSelecting: false }),
    );
    act(() => useAppStore.setState({ transcripts: { [TESTER]: [asking] } }));
    const card = screen.getByRole('group', { name: 'Run this command?' });
    expect(card.textContent).toContain('The Tester asks');
    screen.getByRole('button', { name: 'Open agent' });
  });

  it('counts the ask of an agent with a row here, and leaves the card to that row', () => {
    const view = aView({
      delegations: [
        {
          ...aDelegation({ key: 'tester', role: 'tester', state: 'running' }),
          childAgentId: TESTER,
        },
      ],
    });
    useAppStore.setState({
      agentTurnState: { [TESTER]: { kind: 'blocked', runId: RUN, blockedAt: AT } },
      transcripts: { [TESTER]: [asking] },
      autoTreeViews: { [session.id]: [{ ...view, tree: { ...view.tree, rootAgentId: LEAD } }] },
    });
    render(<Chat given={[stepOf({ askedAtMs: Date.parse(AT) - 1000 })]} />);

    expect(openCards()).toEqual(['What comes next?']);
    screen.getByText('1 of 2');
    expect(document.querySelector('[data-row="decision:permission:tool-1"]')).toBeNull();
  });

  it('asks for the push of an agent on its own page too, with no key', () => {
    const pushed = aDelegation({
      key: 'tester',
      role: 'tester',
      state: 'settled',
      outcome: 'completed',
      settledAt: 1_000,
      result: {
        verified: {
          publish: {
            mode: 'push',
            state: 'awaiting_confirm',
            branch: 'hl/credit-once',
            sha: 'abc1234',
            isConfirmed: false,
            tries: 0,
          },
        },
      },
    });
    const view = aView({ delegations: [{ ...pushed, childAgentId: TESTER }] });
    useAppStore.setState({
      autoTreeViews: { [session.id]: [{ ...view, tree: { ...view.tree, rootAgentId: LEAD } }] },
    });
    render(<Chat agentId={TESTER} />);

    const card = screen.getByRole('group', { name: 'Push hl/credit-once?' });
    expect(card.querySelector('[data-decision-key]')).toBeNull();
  });

  it('asks nothing in a transcript that is only a record', () => {
    leadAsks();
    render(<Chat isAskInChat={false} />);

    expect(screen.queryByRole('group')).toBeNull();
  });
});
