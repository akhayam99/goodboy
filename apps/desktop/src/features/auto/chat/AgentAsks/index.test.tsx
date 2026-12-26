// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { AutoDelegation } from '@goodboy/db';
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
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { ObjectMenuProvider } from '../../../actions/components/ObjectMenuProvider';
import { useAskDecisions } from '../../../chat/testing/askDecisionSurfaces';
import {
  DecisionScope,
  useDecisionDesk,
  useDecisionRows,
} from '../../../decisions/decisionSurfaces';
import { aDelegation, aView, FIXTURE_ROOT, FIXTURE_SESSION } from '../../testing/autoViewFixtures';
import { AutoDelegationLines } from '../AutoDelegationLines';
import { AutoTurnCard } from '../AutoTurnCard';

const IMPL = brandId<AgentId>({ value: 'agent-impl' });
const TEST = brandId<AgentId>({ value: 'agent-test' });
const HELPER = brandId<AgentId>({ value: 'agent-helper' });
const RUN = brandId<ProviderRunId>({ value: 'run-ask' });
const AT = brandId<IsoDateTime>({ value: '2026-11-06T10:00:00.000Z' });
const LATER = brandId<IsoDateTime>({ value: '2026-11-06T10:01:00.000Z' });
const BLOCKED = { kind: 'blocked', runId: RUN, blockedAt: AT } as const;

const ASKING: TurnEvent = {
  kind: 'permission_request',
  runId: RUN,
  toolUseId: 'tool-1',
  toolName: 'Bash',
  input: { command: 'pnpm db:migrate --env test' },
  at: AT,
};

const QUESTION: OpenQuestion = {
  id: brandId<OpenQuestionId>({ value: 'q-stuck' }),
  sessionId: FIXTURE_SESSION,
  createdByAgentId: TEST,
  text: 'When does a delivery count as stuck?',
  suggestedAnswers: ['After three failed tries', 'After one hour'],
  selectMode: 'one',
  isBlocking: true,
  status: 'open',
  userAnswer: null,
  createdAt: LATER,
};

const WORKING: ReadonlyArray<AutoDelegation> = [
  aDelegation({ key: 'impl', role: 'implementer', state: 'running' }),
  aDelegation({ key: 'test', role: 'tester', state: 'running' }),
];

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

type ChatProps = {
  readonly delegations: ReadonlyArray<AutoDelegation>;
  readonly isLatest?: boolean;
  readonly agentId?: AgentId;
};

const Chat = ({ delegations, isLatest = true, agentId = FIXTURE_ROOT }: ChatProps) => {
  const view = aView({ phase: 'waiting', delegations });
  const desk = useDecisionDesk({ scope: FIXTURE_SESSION });
  const decisions = useAskDecisions({
    sessionId: FIXTURE_SESSION,
    agentId,
    isAskInChat: true,
    given: [],
  });
  const { list, insertions } = useDecisionRows({ desk, decisions });
  return (
    <ToastProvider>
      <ObjectMenuProvider>
        <DecisionScope desk={desk} list={list}>
          <AutoTurnCard
            sessionId={FIXTURE_SESSION}
            view={view}
            delegations={delegations}
            agents={[]}
            isLatest={isLatest}
          >
            <AutoDelegationLines
              sessionId={FIXTURE_SESSION}
              view={view}
              delegations={delegations}
              agents={[]}
              onOpenChild={vi.fn()}
              onOpenArtifact={vi.fn()}
            />
          </AutoTurnCard>
          <div data-chat-end="">
            {insertions.map((insertion) => (
              <div key={insertion.key}>
                {typeof insertion.node === 'function' ? null : insertion.node}
              </div>
            ))}
          </div>
        </DecisionScope>
      </ObjectMenuProvider>
    </ToastProvider>
  );
};

const show = ({ delegations, ...rest }: ChatProps) => {
  useAppStore.setState({
    sessions: [aSession({ id: FIXTURE_SESSION })],
    sessionPhaseRuns: {
      [FIXTURE_SESSION]: [
        anAgent({ id: FIXTURE_ROOT, kind: 'auto' }),
        anAgent({ id: IMPL, kind: 'implementer', status: 'running', parentAgentId: FIXTURE_ROOT }),
        anAgent({ id: TEST, kind: 'tester', status: 'running', parentAgentId: FIXTURE_ROOT }),
        anAgent({ id: HELPER, kind: 'scout', status: 'running', parentAgentId: IMPL }),
      ],
    },
    autoTreeViews: { [FIXTURE_SESSION]: [aView({ phase: 'waiting', delegations })] },
  });
  return render(<Chat delegations={delegations} {...rest} />);
};

type RowParams = {
  readonly key: string;
};

const rowOf = ({ key }: RowParams): HTMLElement => {
  const row = document.querySelector<HTMLElement>(`[data-agent-frame="delegation-${key}"]`);
  if (row === null) {
    throw new Error(`No row for ${key}.`);
  }
  return row;
};

const chatEnd = (): string | null | undefined =>
  document.querySelector('[data-chat-end]')?.textContent;

const implAsks = () =>
  useAppStore.setState({
    agentTurnState: { [IMPL]: BLOCKED },
    transcripts: { [IMPL]: [ASKING] },
  });

const testAsks = () =>
  useAppStore.setState({ sessionOpenQuestions: { [FIXTURE_SESSION]: [QUESTION] } });

describe('what an agent asks, in the chat of its Lead', () => {
  it('opens a permission under the agent that asks, once, and marks its row', () => {
    implAsks();
    show({ delegations: WORKING });

    within(rowOf({ key: 'impl' })).getByRole('group', { name: 'Run this command?' });
    expect(screen.getAllByRole('group', { name: 'Run this command?' })).toHaveLength(1);
    expect(chatEnd()).toBe('');
    const row = document.querySelector('[data-agents-row="delegation-impl"]');
    expect(row?.getAttribute('data-state')).toBe('needsYou');
    within(rowOf({ key: 'impl' })).getByText('Waits for your answer');
  });

  it('opens one of two and keeps the other as a line in its own row, with one count', () => {
    implAsks();
    testAsks();
    show({ delegations: WORKING });

    screen.getByText('1 of 2');
    const waiting = within(rowOf({ key: 'test' })).getByRole('button', {
      name: /^When does a delivery count as stuck\? waits after this one/,
    });
    expect(screen.getAllByText('When does a delivery count as stuck?')).toHaveLength(1);

    fireEvent.click(waiting);

    within(rowOf({ key: 'test' })).getByRole('radiogroup', {
      name: 'When does a delivery count as stuck?',
    });
    within(rowOf({ key: 'impl' })).getByRole('button', { name: /^Run this command\? waits/ });
  });

  it('opens the ask of a helper under the agent that started it, and names the helper', () => {
    useAppStore.setState({
      agentTurnState: { [HELPER]: BLOCKED },
      transcripts: { [HELPER]: [ASKING] },
    });
    show({ delegations: WORKING });

    const card = within(rowOf({ key: 'impl' })).getByRole('group', { name: 'Run this command?' });
    expect(card.textContent).toContain('The Scout asks');
    within(card).getByRole('button', { name: 'Open agent' });
  });

  it('allows the one act that was shown and folds it to a line in the row', async () => {
    const allowAndContinue = vi.fn(async () => undefined);
    useAppStore.setState({ allowAndContinue });
    implAsks();
    show({ delegations: WORKING });
    const allow = await screen.findByRole('button', { name: /^Allow and continue/ });
    await waitFor(() => expect(allow.hasAttribute('disabled')).toBe(false));

    await act(async () => {
      fireEvent.click(allow);
    });

    expect(allowAndContinue).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ agentId: IMPL, toolUseId: 'tool-1' }),
    );
    act(() =>
      useAppStore.setState({
        agentTurnState: { [IMPL]: { kind: 'running', runId: RUN, startedAt: AT } },
        transcripts: {
          [IMPL]: [
            ASKING,
            {
              kind: 'permission_decision',
              runId: RUN,
              toolUseId: 'tool-1',
              decision: 'allow',
              scope: 'once',
              ruleId: null,
              decidedBy: 'user',
              at: LATER,
            },
          ],
        },
      }),
    );
    expect(screen.queryByRole('group', { name: 'Run this command?' })).toBeNull();
    within(rowOf({ key: 'impl' })).getByRole('button', {
      name: 'You allowed once pnpm db:migrate --env test',
    });
  });

  it('keeps an answered question as a line under the agent while it works', () => {
    testAsks();
    show({ delegations: WORKING });

    act(() =>
      useAppStore.setState({
        sessionOpenQuestions: { [FIXTURE_SESSION]: [] },
        sessionAnsweredQuestions: {
          [FIXTURE_SESSION]: [{ ...QUESTION, status: 'answered', userAnswer: 'After one hour' }],
        },
      }),
    );

    expect(
      within(rowOf({ key: 'test' })).getByText('After one hour').parentElement?.textContent,
    ).toBe('When does a delivery count as stuck? After one hour');
  });

  it('never folds a group whose agent left a question open', () => {
    testAsks();
    const over = ['impl', 'test'].map((key) =>
      aDelegation({ key, role: 'tester', state: 'settled', outcome: 'completed', settledAt: 9 }),
    );
    show({ delegations: over, isLatest: false });

    within(rowOf({ key: 'test' })).getByRole('group', {
      name: 'When does a delivery count as stuck?',
    });
  });

  it('asks at the end of the chat when the agent has no row here', () => {
    implAsks();
    const [impl, test] = WORKING;
    if (impl === undefined || test === undefined) {
      throw new Error('Two agents were expected.');
    }
    show({ delegations: [{ ...impl, isAdopted: true }, test] });

    expect(chatEnd()).toContain('Run this command?');
    expect(screen.getAllByRole('group', { name: 'Run this command?' })).toHaveLength(1);
  });
});
