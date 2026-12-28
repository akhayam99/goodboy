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
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  brandId,
  type Agent,
  type IsoDateTime,
  type OpenQuestion,
  type OpenQuestionId,
  type ProviderRunId,
  type TurnEvent,
} from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { withAssistantPart } from '../../../../../shared/utils/assistantPart/withAssistantPart';
import { currentStack } from '../../../../../store/slices/navigation/currentStack';
import { sessionPlace } from '../../../../../store/slices/navigation/place';
import type { AutoReadMessage, AutoTreeView } from '../../../../../store/slices/auto-view/state';
import { FIXTURE_ROOT, FIXTURE_SESSION } from '../../../../auto/testing/autoViewFixtures';
import {
  AT,
  gAgent,
  gDelegation,
  gRefusal,
  gResult,
  gRootAgent,
  gView,
} from '../../../../auto/testing/runGraphFixtures';
import { useRunGraph } from '../../../../auto/chat/hooks/useRunGraph';
import { useRunView } from '../../../hooks/useRunView';
import { RunGraph } from '.';

const MINUTE = 60_000;
const session = aSession({ id: FIXTURE_SESSION });
const root: Agent = { ...gRootAgent(), status: 'completed' };

let useAppStore: StoryStore;

type SaidParams = {
  readonly minute: number;
  readonly text: string;
};

const said = ({ minute, text }: SaidParams): TurnEvent => ({
  kind: 'assistant_text',
  runId: brandId<ProviderRunId>({ value: `lead-${minute}` }),
  delta: text,
  at: brandId<IsoDateTime>({ value: new Date(AT + minute * MINUTE).toISOString() }),
});

const ask = ({ minute, text }: SaidParams): AutoReadMessage => ({
  rowId: `ask-${minute}`,
  createdAt: AT + minute * MINUTE,
  text,
  turn: minute,
});

const AGENTS: ReadonlyArray<Agent> = [
  root,
  gAgent({ key: 'a', kind: 'scout' }),
  gAgent({ key: 'b', kind: 'planner' }),
  gAgent({ key: 'c', kind: 'reviewer' }),
  gAgent({ key: 'd', kind: 'tester', status: 'failed' }),
  gAgent({ key: 'e', kind: 'implementer', status: 'running' }),
];

const VIEW: AutoTreeView = {
  ...gView({
    delegations: [
      gDelegation({ key: 'a', role: 'scout', at: AT + MINUTE, runId: 'run-1' }),
      gDelegation({ key: 'b', role: 'planner', at: AT + 11 * MINUTE, runId: 'run-1' }),
      gDelegation({ key: 'c', role: 'reviewer', at: AT + 12 * MINUTE, runId: 'run-2' }),
      gDelegation({
        key: 'd',
        role: 'tester',
        at: AT + 13 * MINUTE,
        runId: 'run-2',
        outcome: 'failed',
      }),
      gDelegation({
        key: 'e',
        role: 'implementer',
        at: AT + 14 * MINUTE,
        runId: 'run-2',
        state: 'running',
      }),
    ],
    results: [gResult({ runId: 'run-2', key: 'b', role: 'planner' })],
    refusals: [
      gRefusal({
        id: 'refusal-1',
        at: AT + 15 * MINUTE,
        runId: 'run-2',
        code: 'same_brief_relaunch',
      }),
    ],
  }),
  rootAsk: 'Why does a retried webhook post a second credit?',
  requests: [ask({ minute: 10, text: 'Fix it and add a test' })],
};

const QUESTION: OpenQuestion = {
  id: brandId<OpenQuestionId>({ value: 'question-1' }),
  sessionId: FIXTURE_SESSION,
  createdByAgentId: AGENTS[5]?.id ?? root.id,
  text: 'How many retries before a Harborline delivery counts as stuck?',
  suggestedAnswers: [],
  isBlocking: true,
  userAnswer: null,
  status: 'open',
  createdAt: brandId<IsoDateTime>({ value: '2026-10-13T12:04:00.000Z' }),
};

type HarnessProps = {
  readonly view?: AutoTreeView;
  readonly leadPhrase?: string | null;
};

const Harness = ({ view = VIEW, leadPhrase = null }: HarnessProps) => {
  const model = useRunGraph({ sessionId: session.id, rootAgentId: root.id, view });
  const runView = useRunView({ agentId: root.id });
  if (model === null) {
    return null;
  }
  return (
    <RunGraph
      session={session}
      agent={root}
      view={view}
      model={model}
      runView={runView}
      leadPhrase={leadPhrase}
    />
  );
};

type SeedParams = {
  readonly questions?: ReadonlyArray<OpenQuestion>;
  readonly agents?: ReadonlyArray<Agent>;
  readonly events?: ReadonlyArray<TurnEvent>;
};

const EVENTS: ReadonlyArray<TurnEvent> = [
  said({ minute: 2, text: 'The retry sends a new delivery id.' }),
];

const seed = ({ questions = [], agents = AGENTS, events = EVENTS }: SeedParams = {}) =>
  useAppStore.setState({
    currentSessionId: FIXTURE_SESSION,
    sessions: [session],
    sessionPhaseRuns: { [FIXTURE_SESSION]: agents },
    sessionOpenQuestions: { [FIXTURE_SESSION]: questions },
    transcripts: { [root.id]: events },
  });

const agentRows = () => screen.queryAllByRole('button', { name: /^\d+(\.\d+)? .+, [A-Z]/ });

const numbers = () =>
  agentRows().map((button) => button.getAttribute('aria-label')?.split(' ')[0] ?? '');

type EntryParams = {
  readonly text: string;
};

const entryHead = ({ text }: EntryParams): HTMLElement => {
  const found = screen
    .getAllByRole('button', { name: /^Request, / })
    .find((button) => button.textContent.includes(text));
  if (found === undefined) {
    throw new Error(`no request ${text}`);
  }
  return found;
};

const finishedView = ({ count }: { readonly count: number }): AutoTreeView => ({
  ...gView({
    delegations: Array.from({ length: count }, (_, index) =>
      gDelegation({ key: `f${index}`, role: 'scout', at: AT + 1 + index, runId: 'run-1' }),
    ),
  }),
  rootAsk: 'Trace the credit',
});

const finishedAgents = ({ count }: { readonly count: number }): ReadonlyArray<Agent> => [
  root,
  ...Array.from({ length: count }, (_, index) => gAgent({ key: `f${index}`, kind: 'scout' })),
];

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({ currentSessionId: FIXTURE_SESSION });
  useAppStore.getState().navigate({
    to: sessionPlace({ sessionId: FIXTURE_SESSION, lens: 'workflows', agentId: FIXTURE_ROOT }),
  });
  useAppStore.getState().amendFocus({ patch: { runView: { agentId: root.id, openKey: null } } });
});

afterEach(cleanup);

describe('the Agents side of a run', () => {
  it('reads from the first request to the last, with the agents in the order of their numbers', () => {
    seed();
    render(<Harness />);

    const heads = screen.getAllByRole('button', { name: /^Request, / });
    expect(heads.map((head) => head.getAttribute('aria-label'))).toEqual([
      'Request, 1 agent, done. Why does a retried webhook post a second credit?',
      'Request, 4 agents, running. Fix it and add a test',
    ]);
    expect(numbers()).toEqual([...numbers()].sort((a, b) => a.localeCompare(b, 'en')));
    expect(numbers()).toHaveLength(5);
  });

  it('says who works and what went wrong in one sentence, with no zero', () => {
    seed();
    render(<Harness />);

    expect(document.querySelector('[data-run-sentence]')?.textContent?.trim()).toBe(
      'One agent is at work. Two agents ended not ok.',
    );
  });

  it('opens what runs, keeps the rest closed, and keeps what the reader opens', () => {
    seed();
    const { unmount } = render(<Harness />);
    const first = entryHead({ text: 'second credit' });
    expect(first.getAttribute('aria-expanded')).toBe('false');
    expect(entryHead({ text: 'Fix it' }).getAttribute('aria-expanded')).toBe('true');

    fireEvent.click(first);
    fireEvent.click(entryHead({ text: 'Fix it' }));
    unmount();
    render(<Harness />);

    expect(entryHead({ text: 'second credit' }).getAttribute('aria-expanded')).toBe('true');
    expect(entryHead({ text: 'Fix it' }).getAttribute('aria-expanded')).toBe('false');
  });

  it('leaves a request open when its last agent ends', () => {
    seed();
    const { rerender } = render(<Harness />);
    const ended: AutoTreeView = {
      ...VIEW,
      delegations: VIEW.delegations.map((delegation) => ({
        ...delegation,
        state: 'settled' as const,
        outcome: delegation.outcome ?? 'completed',
      })),
    };
    act(() =>
      seed({ agents: AGENTS.map((agent) => ({ ...agent, status: 'completed' as const })) }),
    );
    rerender(<Harness view={ended} />);

    expect(entryHead({ text: 'Fix it' }).getAttribute('aria-expanded')).toBe('true');
  });

  it('jumps from a word of the sentence to the first of its kind, then to the next', () => {
    seed();
    render(<Harness />);
    const word = screen.getByRole('button', { name: 'not ok' });

    fireEvent.click(word);
    expect(document.activeElement?.getAttribute('aria-label')).toMatch(/, Failed$/);
    fireEvent.click(word);
    expect(document.activeElement?.getAttribute('aria-label')).toMatch(/, Refused$/);
    fireEvent.click(word);
    expect(document.activeElement?.getAttribute('aria-label')).toMatch(/, Failed$/);
  });

  it('opens one story at a time and closes it on a second click and on Escape', () => {
    seed();
    render(<Harness />);
    const [first, second] = agentRows();
    if (first === undefined || second === undefined) {
      throw new Error('two agents were expected');
    }

    fireEvent.click(first);
    fireEvent.click(second);
    expect(first.getAttribute('aria-expanded')).toBe('false');
    expect(second.getAttribute('aria-expanded')).toBe('true');

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(second.getAttribute('aria-expanded')).toBe('false');
  });

  it('moves with Up and Down over the requests and their agents', () => {
    seed();
    render(<Harness />);
    const first = entryHead({ text: 'second credit' });
    const second = entryHead({ text: 'Fix it' });

    act(() => first.focus());
    fireEvent.keyDown(first, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(second);
    fireEvent.keyDown(second, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(agentRows()[0]);
    fireEvent.keyDown(document.activeElement ?? second, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(second);
  });

  type SaidViewParams = {
    readonly said: string;
    readonly verdict: 'ok' | 'not_ok';
  };

  const saidView = ({ said: text, verdict }: SaidViewParams): AutoTreeView => ({
    ...gView({
      delegations: [
        gDelegation({
          key: 'a',
          role: 'implementer',
          at: AT + MINUTE,
          runId: 'run-1',
          result: {
            outcome: 'completed',
            declared: { summary: text, envelope: { verdict, said: text, needs: '', notes: [] } },
            verified: {
              changedFiles: [{ path: 'postCredit.ts', ownership: 'attempt' }],
              changedTotals: { files: 1, added: 12, removed: 3 },
              checks: [],
            },
          },
        }),
      ],
    }),
    rootAsk: 'Fix the credit',
  });

  it('keeps what an agent that ended ok wrote for the Lead inside its opened story', () => {
    seed({ agents: AGENTS.slice(0, 2) });
    render(<Harness view={saidView({ said: 'The credit keeps its key.', verdict: 'ok' })} />);
    expect(document.body.textContent).not.toContain('keeps its key');

    fireEvent.click(agentRows()[0] ?? document.body);

    expect(document.querySelector('[data-agent-story]')?.textContent).toContain('keeps its key');
  });

  it('does not repeat the row in the opened story, and says there why it was not ok', () => {
    seed({ agents: AGENTS.slice(0, 2) });
    const { rerender } = render(
      <Harness view={saidView({ said: 'The credit keeps its key.', verdict: 'ok' })} />,
    );
    fireEvent.click(agentRows()[0] ?? document.body);
    const story = () => document.querySelector('[data-agent-story]');
    expect(story()?.querySelector('[data-story-line="Made"]')).toBeNull();
    expect(story()?.querySelector('[data-story-line="Did"]')).toBeNull();

    rerender(<Harness view={saidView({ said: 'One credit is missing.', verdict: 'not_ok' })} />);
    const did = story()?.querySelector('[data-story-line="Did"]')?.textContent;
    expect(did).toContain('changed 1 file');
    expect(did).toContain('said not ok: One credit is missing.');
  });

  it('says why an agent ended not ok in its first plain sentence, and nothing without one', () => {
    const note = 'Branch hl/fix-credit at 4f67ace72a.';
    seed({ agents: AGENTS.slice(0, 2) });
    const { rerender } = render(
      <Harness
        view={saidView({ said: `${note} One credit is missing. See it.`, verdict: 'not_ok' })}
      />,
    );
    const line = () => document.querySelector('[data-run-line]')?.textContent;
    expect(line()).toBe('Not okOne credit is missing.');

    rerender(<Harness view={saidView({ said: note, verdict: 'not_ok' })} />);
    expect(line()).toBe('Not ok');
    expect(document.body.textContent).not.toContain('4f67ace72a');
  });

  describe('a request nobody answered', () => {
    const LONG = `pnpm db:migrate ${'--dry-run '.repeat(60)}`.trim();
    const unansweredView = (
      commands: ReadonlyArray<string>,
      reasons: ReadonlyArray<string> = [],
    ): AutoTreeView => ({
      ...VIEW,
      unanswered: commands.map((command, index) => ({
        agentId: AGENTS[1]?.id ?? root.id,
        toolUseId: `tool-${index}`,
        toolName: 'Bash',
        input: { command },
        isUnanswered: reasons[index] === undefined,
        reason: reasons[index] ?? null,
      })),
    });
    const lines = () => [...document.querySelectorAll('[data-run-unanswered]')];

    it('says on an agent that ended ok what was not run, and only on that one', () => {
      seed();
      render(<Harness view={unansweredView(['pnpm db:migrate'])} />);
      fireEvent.click(entryHead({ text: 'Why does a retried webhook' }));

      expect(lines()).toHaveLength(1);
      expect(lines()[0]?.textContent).toBe(
        'Asked to run pnpm db:migrate. Nobody answered, so it was not run.',
      );
      expect(lines()[0]?.closest('[data-run-agent]')?.textContent).toContain('Scout');
    });

    it('names the first of several and says how many more', () => {
      seed();
      render(<Harness view={unansweredView(['pnpm db:migrate', 'pnpm test', 'pnpm lint'])} />);
      fireEvent.click(entryHead({ text: 'Why does a retried webhook' }));

      expect(lines()[0]?.textContent).toBe(
        'Asked to run pnpm db:migrate and 2 more. Nobody answered, so they were not run.',
      );
    });

    it('cuts a long command in the row and shows every one whole in the opened story', () => {
      seed();
      render(<Harness view={unansweredView([LONG, 'pnpm test'])} />);
      fireEvent.click(entryHead({ text: 'Why does a retried webhook' }));
      const cut = lines()[0]?.querySelector('code')?.textContent ?? '';
      expect(cut).toMatch(/^pnpm db:migrate .*…$/);
      expect(cut.length).toBeLessThanOrEqual(80);

      fireEvent.click(agentRows()[0] ?? document.body);

      const part = document.querySelector('[data-story-line="Not run"]');
      expect([...(part?.querySelectorAll('code') ?? [])].map((code) => code.textContent)).toEqual([
        LONG,
        'pnpm test',
      ]);
    });

    it('says the reason of a denial that has one, never that nobody answered', () => {
      const reason =
        'The scout grants cover it, so it was not run: git status. Continue the agent.';
      const words =
        "This agent may run it, but the work went on first, so it wasn't run. Tell the Lead to try it again.";
      seed();
      render(<Harness view={unansweredView(['git status'], [reason])} />);
      fireEvent.click(entryHead({ text: 'Why does a retried webhook' }));

      expect(lines()[0]?.textContent).toBe(`Asked to run git status. ${words}`);
      fireEvent.click(agentRows()[0] ?? document.body);
      expect(document.querySelector('[data-story-line="Not run"]')?.textContent).toContain(words);
      expect(screen.queryByText(/Nobody answered|Continue the agent/)).toBeNull();
    });

    it('claims no silence for several when one of them has a reason', () => {
      seed();
      render(
        <Harness
          view={unansweredView(['git status', 'pnpm test'], ['The scout grants cover it.'])}
        />,
      );
      fireEvent.click(entryHead({ text: 'Why does a retried webhook' }));

      expect(lines()[0]?.textContent).toBe(
        'Asked to run git status and 1 more. They were not run.',
      );
    });

    it('says nothing when every request had an answer', () => {
      seed();
      render(<Harness view={unansweredView([])} />);
      fireEvent.click(entryHead({ text: 'Why does a retried webhook' }));

      expect(lines()).toEqual([]);
      expect(screen.queryByText('Not run')).toBeNull();
    });
  });

  it('says why a refused agent was not started, in plain words, with no code', () => {
    seed();
    render(<Harness />);
    const row = agentRows().find((button) => button.textContent.includes('Refused'));

    expect(row?.querySelector('[data-run-line]')?.textContent?.length).toBeGreaterThan(
      'Refused'.length,
    );
    expect(document.body.textContent).not.toContain('same_brief_relaunch');
  });

  it('shows the question and Answer on the agent that waits, until it is answered', () => {
    seed({ questions: [QUESTION] });
    render(<Harness />);

    expect(document.querySelector('[data-run-line]')).not.toBeNull();
    expect(document.body.textContent).toContain(QUESTION.text);
    const answer = screen.getByRole('button', { name: 'Answer' });
    expect(answer.getAttribute('data-variant')).toBe('primary');
    fireEvent.click(answer);
    expect(currentStack(useAppStore.getState()).entries.length).toBeGreaterThan(0);

    act(() => seed({ questions: [] }));
    expect(screen.queryByRole('button', { name: 'Answer' })).toBeNull();
  });

  it('says who uses the folder an agent waits for, and Queued when nobody does', () => {
    const inFolder = { worktreePath: '~/code/harborline/payments-api-retry-cap' };
    const works = gDelegation({ key: 'a', at: AT + 1, runId: 'run-1', state: 'running' });
    const waits = gDelegation({ key: 'b', at: AT + 2, runId: 'run-1', state: 'accepted' });
    seed({
      agents: [
        root,
        gAgent({ key: 'a', kind: 'implementer', status: 'running' }),
        gAgent({ key: 'b', kind: 'implementer', status: 'pending' }),
      ],
    });
    const viewOf = ({ target }: Pick<typeof works, 'target'>): AutoTreeView => ({
      ...gView({
        delegations: [
          { ...works, target: inFolder },
          { ...waits, target },
        ],
      }),
      rootAsk: 'Cap the retries and write each stop to the log',
    });
    const { rerender } = render(<Harness view={viewOf({ target: inFolder })} />);

    expect(screen.getByText('Folder in use by Implementer 1').textContent).not.toBe('');
    expect(screen.getAllByRole('button', { name: /, Folder in use by / })).toHaveLength(1);

    rerender(<Harness view={viewOf({ target: {} })} />);
    expect(screen.queryByText('Folder in use by Implementer 1')).toBeNull();
    expect(screen.getAllByRole('button', { name: /, Queued$/ })).toHaveLength(1);
  });

  it('starts with the first plain sentence and opens the answer as it was written', () => {
    const text = 'Pushed as 4f67ace72a.\n\nThe retry sends a new id.';
    seed({ agents: [root], events: [said({ minute: 1, text })] });
    const view: AutoTreeView = {
      ...gView({}),
      rootAsk: 'Why?',
      requests: [ask({ minute: 20, text: 'And now?' })],
    };
    render(<Harness view={view} />);
    const head = entryHead({ text: 'Why?' });
    expect(head.textContent).toContain('The retry sends a new id.');
    expect(document.body.textContent).not.toContain('4f67ace72a');

    fireEvent.click(head);

    expect(document.body.textContent).toContain('Pushed as 4f67ace72a.');
  });

  it('shows what Fido added only in the opened request, and says when Fido wrote it all', () => {
    seed({ agents: [root], events: [] });
    const view: AutoTreeView = {
      ...gView({}),
      rootAsk: withAssistantPart({
        words: 'Fix it',
        part: 'the retry in ledger-core',
        isWhole: false,
      }),
      requests: [
        ask({ minute: 20, text: withAssistantPart({ words: '', part: 'Test it', isWhole: true }) }),
      ],
    };
    render(<Harness view={view} />);
    expect(document.body.textContent).not.toContain('the retry in ledger-core');
    expect(entryHead({ text: 'Test it' }).textContent).toContain('Fido wrote');
    expect(entryHead({ text: 'Fix it' }).textContent).not.toContain('Fido wrote');

    fireEvent.click(entryHead({ text: 'Fix it' }));

    expect(document.body.textContent).toContain('Added by Fido: the retry in ledger-core');
  });

  it('tells a run with no agent yet, and one with no answer at the end', () => {
    seed({ agents: [root], events: [] });
    const view = { ...gView({}), rootAsk: 'Trace the credit' };
    const { rerender } = render(
      <Harness view={{ ...view, tree: { ...view.tree, phase: 'deciding' } }} />,
    );
    expect(document.body.textContent).toContain('The Lead reads your request.');

    rerender(<Harness view={view} />);
    expect(document.body.textContent).toContain('The Lead wrote no answer.');
  });

  it('reads the chat of the Lead when the page opens on this side', () => {
    const load = vi.fn(async () => undefined);
    seed({ agents: [root] });
    useAppStore.setState({ transcripts: {}, loadAgentTranscript: load });
    render(<Harness view={{ ...gView({}), rootAsk: 'Trace the credit' }} />);

    expect(load).toHaveBeenCalledWith(FIXTURE_SESSION, root.id, { isSelecting: true });
    expect(document.body.textContent).toContain('Reading the answer.');
  });

  it('shows every agent of a finished request, and folds the done ones while others work', () => {
    seed({ agents: finishedAgents({ count: 12 }) });
    const { unmount } = render(<Harness view={finishedView({ count: 12 })} />);
    expect(agentRows()).toHaveLength(12);
    unmount();

    seed({
      agents: [
        ...finishedAgents({ count: 12 }),
        gAgent({ key: 'e', kind: 'implementer', status: 'running' }),
      ],
    });
    const view = finishedView({ count: 12 });
    render(
      <Harness
        view={{
          ...view,
          delegations: [
            ...view.delegations,
            gDelegation({
              key: 'e',
              role: 'implementer',
              at: AT + 9_000,
              runId: 'run-1',
              state: 'running',
            }),
          ],
        }}
      />,
    );
    expect(agentRows()).toHaveLength(1);

    const fold = screen.getByRole('button', { name: '12 done' });
    expect(fold.querySelectorAll('[data-agent-node]')).toHaveLength(3);

    fireEvent.click(fold);
    expect(agentRows()).toHaveLength(13);
    expect(fold.querySelectorAll('[data-agent-node]')).toHaveLength(3);
  });

  it('keeps an agent that ends under the pointer where it is until the pointer leaves', () => {
    const agents = [
      ...finishedAgents({ count: 9 }),
      gAgent({ key: 'e', kind: 'implementer', status: 'running' }),
      gAgent({ key: 'g', kind: 'tester', status: 'running' }),
    ];
    const viewOf = ({ isEnded }: { readonly isEnded: boolean }): AutoTreeView => {
      const view = finishedView({ count: 9 });
      return {
        ...view,
        delegations: [
          ...view.delegations,
          gDelegation({
            key: 'e',
            role: 'implementer',
            at: AT + 9_000,
            runId: 'run-1',
            state: isEnded ? 'settled' : 'running',
          }),
          gDelegation({
            key: 'g',
            role: 'tester',
            at: AT + 9_001,
            runId: 'run-1',
            state: 'running',
          }),
        ],
      };
    };
    seed({ agents });
    const { rerender } = render(<Harness view={viewOf({ isEnded: false })} />);
    const list = screen.getByRole('list', { name: 'Requests' });
    fireEvent.pointerEnter(list);
    act(() =>
      seed({
        agents: agents.map((agent) =>
          agent.id === 'agent-e' ? { ...agent, status: 'completed' as const } : agent,
        ),
      }),
    );
    rerender(<Harness view={viewOf({ isEnded: true })} />);
    expect(agentRows()).toHaveLength(2);

    fireEvent.pointerLeave(list);
    expect(agentRows()).toHaveLength(1);
  });

  it('draws 118 agents and a hundred requests', () => {
    const count = 118;
    const base = finishedView({ count });
    const view: AutoTreeView = {
      ...base,
      requests: Array.from({ length: 99 }, (_, index) =>
        ask({ minute: index + 1, text: `Request ${index}` }),
      ),
    };
    seed({ agents: finishedAgents({ count }) });
    render(<Harness view={view} />);

    expect(screen.getAllByRole('button', { name: /^Request, / })).toHaveLength(100);
    fireEvent.click(entryHead({ text: 'Trace the credit' }));
    expect(agentRows()).toHaveLength(count);
  });
});
