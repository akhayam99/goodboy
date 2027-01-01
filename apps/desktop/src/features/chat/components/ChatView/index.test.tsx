// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PAGE_MEASURE } from '@goodboy/ui';
import {
  brandId,
  type AgentId,
  type OpenQuestionId,
  type Session,
  type SessionId,
} from '@goodboy/types';
import { agentPlace } from '../../../../store/slices/navigation/place';

const transcriptRowsMock = vi.hoisted(() => vi.fn());
const workflowAdvance = vi.hoisted(() => ({ visible: false }));

const noQuestions = vi.hoisted((): Record<string, ReadonlyArray<unknown>> => ({}));
const noTranscriptGaps = vi.hoisted((): Record<string, unknown> => ({}));

const { state, openQuestions, answeredQuestions, transcriptItems } = vi.hoisted(() => ({
  openQuestions: { current: [] as ReadonlyArray<unknown> },
  answeredQuestions: { current: [] as ReadonlyArray<unknown> },
  transcriptItems: { current: [] as ReadonlyArray<unknown> },
  state: {
    sessions: [] as ReadonlyArray<Session>,
    selectedAgentId: {} as Record<string, string | null>,
    transcripts: {} as Record<string, unknown>,
    transcriptGaps: noTranscriptGaps,
    loadAgentTranscript: vi.fn(async () => undefined),
    navigate: vi.fn(),
    requestQuestionFocus: vi.fn(),
    loadSessionArtifacts: vi.fn(async () => undefined),
    advanceClusterImplementation: vi.fn(async () => undefined),
    markAgentSeen: vi.fn(async () => undefined),
    sessionPhaseRuns: {} as Record<string, ReadonlyArray<unknown>>,
    sessionOpenQuestions: noQuestions,
    heldAnswers: [],
    sessionResolveAttempts: {} as Record<string, ReadonlyArray<unknown>>,
    sessionPlans: {} as Record<string, ReadonlyArray<unknown>>,
    sessionWorktrees: {} as Record<string, ReadonlyArray<string>>,
    sessionBranches: {} as Record<string, string>,
    sessionProjectMounts: {} as Record<string, ReadonlyArray<never>>,
    sessionActiveProject: {} as Record<string, string>,
    projects: [] as ReadonlyArray<{
      id: string;
      workspaceId: string;
      rootPath: string;
      kind: 'repo' | 'folder';
    }>,
    workspaces: [] as ReadonlyArray<{ id: string; rootPath: string; kind: string }>,
    authResults: {} as Record<string, unknown>,
    refreshProviders: vi.fn(async () => undefined),
    settings: {} as Record<string, string>,
    autoTreeViews: {},
    agentRunHistory: {},
    runRouting: {},
    agentTurnState: {} as Record<string, unknown>,
    agentWriterWait: {} as Record<string, unknown>,
    toolNeeds: {},
    agentKindOverride: {} as Record<string, string>,
    agentUnseenSince: Object.fromEntries<string>([]),
    sessionWorkflows: {} as Record<string, ReadonlyArray<unknown>>,
    resolveMergeConflicts: vi.fn(async () => undefined),
    loadSessionOpenQuestions: vi.fn(async () => undefined),
    loadSessionAnsweredQuestions: vi.fn(async () => undefined),
    loadSessionSlackDrafts: vi.fn(async () => undefined),
    openQuestionScrollTarget: null as { agentId: string; questionId: string } | null,
    clearOpenQuestionScroll: vi.fn(() => undefined),
    requestOpenQuestionScroll: vi.fn(() => undefined),
    openDrawer: vi.fn((_request: unknown) => undefined),
  },
}));

vi.mock('../../../../store', async () => ({
  ...(await import('../../../../store/slices/navigation/place')),
  EMPTY_ARRAY: [] as readonly never[],
  useAppStore: Object.assign(<T,>(selector: (s: typeof state) => T) => selector(state), {
    getState: () => state,
  }),
  useSessionLoading: () => ({ transcript: false }),
  useSessionOpenQuestions: () => openQuestions.current,
  useSessionAnsweredQuestions: () => answeredQuestions.current,
  useSessionSlackDrafts: () => [],
  useTranscript: () => [],
}));

vi.mock('../../../../shared/components/Toast', () => ({
  useToast: () => ({ showToast: vi.fn() }),
  useToastLift: () => undefined,
}));

vi.mock('./OpenQuestionInlineCard', () => ({
  OpenQuestionInlineCard: () => null,
}));

vi.mock('./OpenQuestionCluster', () => ({
  OpenQuestionCluster: ({ questions }: { questions: ReadonlyArray<{ id: string }> }) => (
    <div data-testid="cluster">{questions.map((q) => q.id).join(',')}</div>
  ),
}));

vi.mock('../../utils/transcript-items', () => ({
  filterEventsByRunId: () => [],
  reduceTranscript: () => transcriptItems.current,
}));

vi.mock('../TranscriptCards', () => ({
  TranscriptCard: () => null,
}));

vi.mock('../AuthRequiredCallout', () => ({
  AuthRequiredCallout: () => null,
}));

vi.mock('../ChatInput', () => ({
  ChatInput: () => null,
}));

vi.mock('./TranscriptRows', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./TranscriptRows')>();
  const { createElement } = await import('react');
  return {
    TranscriptRows: (props: Parameters<typeof actual.TranscriptRows>[0]) => {
      transcriptRowsMock(props);
      return createElement(actual.TranscriptRows, props);
    },
  };
});

vi.mock('../../../../features/worktree/worktree', () => ({
  worktreeDiff: vi.fn(async () => ''),
}));

import { ownSends } from '../../../../store/slices/agentQueue/ownSends';
import { ChatView } from './index';
import { TRANSCRIPT_FLOOR_PX } from './useScrollPin';

const session: Session = {
  id: 'sess-1',
  workspaceId: 'ws-1',
  goal: 'g',
  workflowRuns: [],
  state: { kind: 'idle' },
  providerPreference: { defaultProvider: 'anthropic' },
} as unknown as Session;

beforeEach(() => {
  state.sessions = [session];
  state.selectedAgentId = {};
  state.sessionOpenQuestions = {};
  state.transcripts = { 'agent-1': [], 'agent-2': [] };
  state.sessionPhaseRuns = {};
  state.sessionWorktrees = {};
  state.sessionBranches = {};
  state.sessionProjectMounts = {};
  state.sessionActiveProject = {};
  state.projects = [{ id: 'project-1', workspaceId: 'ws-1', rootPath: '/repo', kind: 'repo' }];
  state.workspaces = [{ id: 'ws-1', rootPath: '/repo', kind: 'repo' }];
  state.authResults = {};
  state.settings = {};
  state.agentTurnState = {};
  state.agentKindOverride = {};
  state.sessionWorkflows = {};
  state.openQuestionScrollTarget = null;
  state.loadSessionOpenQuestions.mockClear();
  state.loadSessionAnsweredQuestions.mockClear();
  state.clearOpenQuestionScroll.mockClear();
  state.requestOpenQuestionScroll.mockClear();
  state.loadAgentTranscript.mockClear();
  state.navigate.mockClear();
  state.loadSessionArtifacts.mockClear();
  state.advanceClusterImplementation.mockClear();
  transcriptRowsMock.mockClear();
  state.openDrawer.mockClear();
  openQuestions.current = [];
  answeredQuestions.current = [];
  transcriptItems.current = [];
  workflowAdvance.visible = false;
  (Element.prototype as unknown as { scrollTo: unknown }).scrollTo = vi.fn();
  (Element.prototype as unknown as { scrollIntoView: unknown }).scrollIntoView = vi.fn();
});
afterEach(cleanup);

describe('ChatView', () => {
  it('offers the worktree diff to a session that owns a branch', () => {
    state.sessionWorktrees = { 'sess-1': ['/repo/.goodboy/worktrees/gb-1'] };
    state.sessionBranches = { 'sess-1': 'gb/thing' };
    state.sessionProjectMounts = {
      'sess-1': [
        {
          projectId: 'project-1',
          mountName: 'repo',
          repoRoot: '/repo',
          worktreePath: '/repo/.goodboy/worktrees/gb-1',
          branch: 'gb/thing',
        },
      ],
    } as never;
    state.sessionActiveProject = { 'sess-1': 'project-1' };
    state.selectedAgentId = { 'sess-1': 'agent-1' };
    transcriptItems.current = [
      { kind: 'user_text', key: 'u0', text: 'hi', at: '2026-06-13T00:00:00.000Z' },
    ];
    render(<ChatView session={session} />);
    const props = transcriptRowsMock.mock.calls.at(-1)?.[0] as {
      onOpenDiff: (path: string) => void;
    };
    props.onOpenDiff('src/ledger.ts');
    expect(state.openDrawer).toHaveBeenCalledWith({
      kind: 'file-diff',
      sessionId: 'sess-1',
      payload: {
        source: { kind: 'worktree', worktreePath: '/repo/.goodboy/worktrees/gb-1' },
        path: 'src/ledger.ts',
      },
    });
  });

  it('offers no worktree diff to a branchless session in a repo workspace', () => {
    state.sessionWorktrees = { 'sess-1': ['/repo/sessions/study-plan'] };
    state.sessionBranches = { 'sess-1': '' };
    state.selectedAgentId = { 'sess-1': 'agent-1' };
    transcriptItems.current = [
      { kind: 'user_text', key: 'u0', text: 'hi', at: '2026-06-13T00:00:00.000Z' },
    ];
    render(<ChatView session={session} />);
    const props = transcriptRowsMock.mock.calls.at(-1)?.[0] as {
      onOpenDiff: (path: string) => void;
    };
    props.onOpenDiff('src/ledger.ts');
    expect(state.openDrawer).not.toHaveBeenCalled();
  });

  it('tightens the top inset under a pane header', () => {
    state.selectedAgentId = { 'sess-1': 'agent-1' };
    transcriptItems.current = [
      { kind: 'user_text', key: 'u0', text: 'hi', at: '2026-06-13T00:00:00.000Z' },
    ];
    const viewportOf = (root: HTMLElement) => {
      let node = root.querySelector('ul[data-find-root]')?.parentElement ?? null;
      while (node !== null && !node.className.includes('overflow-y-auto')) {
        node = node.parentElement;
      }
      return node;
    };
    const tight = render(<ChatView session={session} topInset="tight" />);
    expect(viewportOf(tight.container)?.className).toContain('pt-2');
    cleanup();
    const roomy = render(<ChatView session={session} />);
    expect(viewportOf(roomy.container)?.className).toContain('pt-6');
  });

  it('marks the growing list, not the full height column, as the content the scroll follows', () => {
    state.selectedAgentId = { 'sess-1': 'agent-1' };
    transcriptItems.current = [
      { kind: 'user_text', key: 'u0', text: 'hi', at: '2026-06-13T00:00:00.000Z' },
    ];
    const { container } = render(<ChatView session={session} />);
    const content = container.querySelector('[data-scroll-content]');

    expect(content?.tagName).toBe('UL');
    expect(content?.hasAttribute('data-find-root')).toBe(true);
  });

  it('reads the transcript on the agent measure, in one page column', () => {
    state.selectedAgentId = { 'sess-1': 'agent-1' };
    transcriptItems.current = [
      { kind: 'user_text', key: 'u0', text: 'hi', at: '2026-06-13T00:00:00.000Z' },
    ];
    const { container } = render(<ChatView session={session} />);
    const content = container.querySelector('[data-scroll-content]');

    expect(PAGE_MEASURE.agent).toBe('measure');
    expect(content?.closest('[data-page-column]')).not.toBeNull();
    expect(content?.parentElement?.querySelectorAll('[data-scroll-content]')).toHaveLength(1);
  });

  it('ends the transcript on a 24px floor under the last line', () => {
    state.selectedAgentId = { 'sess-1': 'agent-1' };
    transcriptItems.current = [
      { kind: 'user_text', key: 'u0', text: 'hi', at: '2026-06-13T00:00:00.000Z' },
    ];
    const { container } = render(<ChatView session={session} />);
    const tail = container.querySelector<HTMLElement>('[data-transcript-tail]');

    expect(tail?.style.height).toBe(`${TRANSCRIPT_FLOOR_PX}px`);
    expect(TRANSCRIPT_FLOOR_PX).toBe(60);
    expect(tail?.previousElementSibling?.hasAttribute('data-scroll-content')).toBe(true);
  });

  it('keeps Jump to latest out of sight while nothing is behind the reader', () => {
    state.selectedAgentId = { 'sess-1': 'agent-1' };
    transcriptItems.current = [
      { kind: 'user_text', key: 'u0', text: 'hi', at: '2026-06-13T00:00:00.000Z' },
    ];
    const { container } = render(<ChatView session={session} />);

    expect(container.querySelector('[data-jump-to-latest]')?.getAttribute('data-visible')).toBe(
      'false',
    );
  });

  it('makes room under a sent message so it can sit 40px under the top, and not for one already there', () => {
    const client = vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(600);
    state.selectedAgentId = { 'sess-1': 'agent-1' };
    state.transcripts = { 'agent-1': [] };
    transcriptItems.current = [
      { kind: 'user_text', key: 'u0', text: 'hi', at: '2026-06-13T00:00:00.000Z' },
    ];
    const { container, rerender } = render(<ChatView session={session} />);
    const tail = () => container.querySelector<HTMLElement>('[data-transcript-tail]');
    expect(tail()?.style.height).toBe(`${TRANSCRIPT_FLOOR_PX}px`);

    transcriptItems.current = [
      { kind: 'user_text', key: 'u0', text: 'hi', at: '2026-06-13T00:00:00.000Z' },
      { kind: 'user_text', key: 'u1', text: 'and again', at: '2026-06-13T00:00:05.000Z' },
    ];
    ownSends.mark({ agentId: brandId<AgentId>({ value: 'agent-1' }) });
    rerender(<ChatView session={session} />);

    expect(tail()?.style.height).toBe(
      `${TRANSCRIPT_FLOOR_PX + (600 - 40 - TRANSCRIPT_FLOOR_PX)}px`,
    );
    client.mockRestore();
  });

  it('leaves the growing list out of the live regions so no row is read aloud as it lands', () => {
    state.selectedAgentId = { 'sess-1': 'agent-1' };
    transcriptItems.current = [
      { kind: 'user_text', key: 'u0', text: 'hi', at: '2026-06-13T00:00:00.000Z' },
    ];
    const { container } = render(<ChatView session={session} />);
    const content = container.querySelector('[data-scroll-content]');

    expect(content?.hasAttribute('aria-live')).toBe(false);
    expect(content?.closest('[aria-live]')).toBeNull();
  });

  it('shows the skeleton, never the empty state, while the transcript is not cached', () => {
    state.selectedAgentId = { 'sess-1': 'agent-1' };
    state.transcripts = {};
    render(<ChatView session={session} isActive />);
    screen.getByRole('status', { name: 'Loading transcript' });
    expect(state.loadAgentTranscript).toHaveBeenCalledWith('sess-1', 'agent-1', {
      isSelecting: true,
    });
  });

  it('shows no skeleton when the transcript is already cached', () => {
    state.selectedAgentId = { 'sess-1': 'agent-1' };
    render(<ChatView session={session} isActive />);
    expect(screen.queryByRole('status', { name: 'Loading transcript' })).toBeNull();
  });

  it.each([
    { on: 'loads', load: () => new Promise<undefined>(() => undefined), role: 'status' },
    {
      on: 'fails to load',
      load: () => Promise.reject(new Error('disk read failed')),
      role: 'alert',
    },
  ])('keeps a decision in the chat while the transcript $on', async ({ load, role }) => {
    state.selectedAgentId = { 'sess-1': 'agent-1' };
    state.transcripts = {};
    transcriptItems.current = [];
    state.loadAgentTranscript.mockImplementationOnce(load);
    transcriptRowsMock.mockClear();
    const decision = {
      id: 'plan:1',
      askedAtMs: 1,
      isBlocking: false,
      node: <p>Approve the plan?</p>,
    };
    render(<ChatView session={session} isActive mode="conversation" decisions={[decision]} />);

    expect((await screen.findAllByRole(role)).length).toBeGreaterThan(0);
    expect(transcriptRowsMock).toHaveBeenLastCalledWith(
      expect.objectContaining({
        insertions: [expect.objectContaining({ key: 'decision:plan:1' })],
      }),
    );
  });

  it('shows the load error, then the rows after Retry reloads that agent', async () => {
    state.selectedAgentId = { 'sess-1': 'agent-1' };
    state.transcripts = {};
    transcriptItems.current = [
      { kind: 'user_text', key: 'u0', text: 'hi', at: '2026-06-13T00:00:00.000Z' },
    ];
    state.loadAgentTranscript.mockRejectedValueOnce(new Error('disk read failed'));
    const { rerender } = render(<ChatView session={session} isActive />);
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('disk read failed');
    expect(screen.queryByRole('status', { name: 'Loading transcript' })).toBeNull();

    state.loadAgentTranscript.mockImplementationOnce(async () => {
      state.transcripts = { 'agent-1': [] };
    });
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await act(async () => {
      await Promise.resolve();
    });
    expect(state.loadAgentTranscript).toHaveBeenCalledTimes(2);
    expect(state.loadAgentTranscript).toHaveBeenLastCalledWith('sess-1', 'agent-1', {
      isSelecting: true,
    });
    expect(screen.queryByRole('alert')).toBeNull();
    transcriptRowsMock.mockClear();
    rerender(<ChatView session={session} isActive />);
    expect(screen.queryByRole('status', { name: 'Loading transcript' })).toBeNull();
    expect(transcriptRowsMock).toHaveBeenCalled();
  });

  it('renders without throwing on an empty session', () => {
    const { container } = render(<ChatView session={session} />);
    expect(container.firstChild).not.toBeNull();
  });

  it('renders nothing above the composer when no workflow action is available', () => {
    state.selectedAgentId = { 'sess-1': 'agent-1' };
    workflowAdvance.visible = false;
    render(<ChatView session={session} />);
    expect(screen.queryByTestId('workflow-advance-slot')).toBeNull();
  });

  it('loads open and answered questions on mount', () => {
    render(<ChatView session={session} />);
    expect(state.loadSessionOpenQuestions).toHaveBeenCalledWith('sess-1');
    expect(state.loadSessionAnsweredQuestions).toHaveBeenCalledWith('sess-1');
  });

  it('loads the session artifacts when the chat is the active surface', () => {
    render(<ChatView session={session} isActive />);
    expect(state.loadSessionArtifacts).toHaveBeenCalledWith('sess-1');
  });

  it('loads no session artifacts while the chat is not the active surface', () => {
    render(<ChatView session={session} isActive={false} />);
    expect(state.loadSessionArtifacts).not.toHaveBeenCalled();
  });

  it('consumes a matching scroll target with no painted anchor', () => {
    state.selectedAgentId = { 'sess-1': 'agent-1' };
    state.openQuestionScrollTarget = { agentId: 'agent-1', questionId: 'oq-1' };
    render(<ChatView session={session} />);
    expect(state.clearOpenQuestionScroll).toHaveBeenCalled();
  });

  it('clusters same-turn questions for the selected agent, sorted by createdAt', () => {
    state.selectedAgentId = { 'sess-1': 'agent-1' };
    transcriptItems.current = [
      { kind: 'user_text', key: 'u0', text: 'hi', at: '2026-06-13T00:00:00.000Z' },
    ];
    openQuestions.current = [
      {
        id: 'q-late',
        createdByAgentId: 'agent-1',
        turnOrdinal: 0,
        createdAt: '2026-06-13T00:00:02.000Z',
      },
      {
        id: 'q-early',
        createdByAgentId: 'agent-1',
        turnOrdinal: 0,
        createdAt: '2026-06-13T00:00:01.000Z',
      },
      {
        id: 'q-other-agent',
        createdByAgentId: 'agent-2',
        turnOrdinal: 0,
        createdAt: '2026-06-13T00:00:00.000Z',
      },
      {
        id: 'q-no-ordinal',
        createdByAgentId: 'agent-1',
        turnOrdinal: null,
        createdAt: '2026-06-13T00:00:00.000Z',
      },
    ];

    render(<ChatView session={session} />);

    const clusters = screen.getAllByTestId('cluster');
    expect(clusters).toHaveLength(2);
    expect(clusters.map((cluster) => cluster.textContent)).toEqual([
      'q-early,q-late',
      'q-no-ordinal',
    ]);
    expect(screen.queryByText('q-other-agent')).toBeNull();
  });

  it('opens a question outside the selected chat on its own address', () => {
    state.selectedAgentId = { 'sess-1': 'agent-1' };
    state.sessionPhaseRuns = {
      'sess-1': [
        { id: 'agent-1', name: 'planner' },
        { id: 'agent-2', name: 'implementer' },
      ],
    };
    openQuestions.current = [
      {
        id: 'q-other-agent',
        createdByAgentId: 'agent-2',
        turnOrdinal: 3,
        createdAt: '2026-06-13T00:00:00.000Z',
      },
    ];
    state.sessionOpenQuestions = { 'sess-1': openQuestions.current };

    render(<ChatView session={session} />);
    fireEvent.click(screen.getByRole('button', { name: '1 open question from implementer' }));

    expect(state.navigate).toHaveBeenCalledWith({
      to: agentPlace({
        sessionId: brandId<SessionId>({ value: 'sess-1' }),
        agentId: brandId<AgentId>({ value: 'agent-2' }),
      }),
    });
    expect(state.requestQuestionFocus).toHaveBeenCalledWith({
      questionId: brandId<OpenQuestionId>({ value: 'q-other-agent' }),
    });
  });

  it('never offers a fix run question as a banner on another agent chat', () => {
    state.selectedAgentId = { 'sess-1': 'agent-1' };
    state.sessionPhaseRuns = {
      'sess-1': [
        { id: 'agent-1', name: 'planner' },
        { id: 'agent-2', name: 'Fix run' },
      ],
    };
    state.sessionResolveAttempts = {
      'sess-1': [{ id: 'attempt-1', agentId: 'agent-2', threadIds: ['t1'] }],
    };
    openQuestions.current = [
      {
        id: 'q-fix-run',
        createdByAgentId: 'agent-2',
        turnOrdinal: 3,
        createdAt: '2026-06-13T00:00:00.000Z',
      },
    ];

    render(<ChatView session={session} />);

    expect(screen.queryByRole('button', { name: /open question/ })).toBeNull();
  });

  it('shows no banner about other agents on the chat of a fix run', () => {
    state.selectedAgentId = { 'sess-1': 'agent-2' };
    state.sessionPhaseRuns = {
      'sess-1': [
        { id: 'agent-1', name: 'planner' },
        { id: 'agent-2', name: 'Fix run' },
      ],
    };
    state.sessionResolveAttempts = {
      'sess-1': [{ id: 'attempt-1', agentId: 'agent-2', threadIds: ['t1'] }],
    };
    openQuestions.current = [
      {
        id: 'q-planner',
        createdByAgentId: 'agent-1',
        turnOrdinal: 1,
        createdAt: '2026-06-13T00:00:00.000Z',
      },
    ];

    render(<ChatView session={session} />);

    expect(screen.queryByRole('button', { name: /open question/ })).toBeNull();
  });

  it('splits questions from different turns into separate clusters', () => {
    state.selectedAgentId = { 'sess-1': 'agent-1' };
    transcriptItems.current = [
      { kind: 'user_text', key: 'u0', text: 'hi', at: '2026-06-13T00:00:00.000Z' },
    ];
    openQuestions.current = [
      {
        id: 'q-turn0',
        createdByAgentId: 'agent-1',
        turnOrdinal: 0,
        createdAt: '2026-06-13T00:00:00.000Z',
      },
      {
        id: 'q-turn1',
        createdByAgentId: 'agent-1',
        turnOrdinal: 1,
        createdAt: '2026-06-13T00:00:01.000Z',
      },
    ];

    render(<ChatView session={session} />);

    const clusters = screen.getAllByTestId('cluster');
    expect(clusters.map((c) => c.textContent)).toEqual(['q-turn0', 'q-turn1']);
  });

  it('positions OQ cluster before oq_answer boundary (temporal ordering)', () => {
    state.selectedAgentId = { 'sess-1': 'agent-1' };
    transcriptItems.current = [
      { kind: 'user_text', key: 'u0', text: 'hi', at: '2026-06-13T00:00:00.000Z' },
      { kind: 'assistant_text', key: 'a0', text: 'response' },
      { kind: 'oq_answer', key: 'oq-a-1' },
      { kind: 'assistant_text', key: 'a1', text: 'follow-up' },
    ];
    answeredQuestions.current = [
      {
        id: 'q-answered',
        createdByAgentId: 'agent-1',
        turnOrdinal: 1,
        status: 'answered',
        userAnswer: 'yes',
        createdAt: '2026-06-13T00:00:01.000Z',
      },
    ];

    render(<ChatView session={session} />);

    const clusters = screen.getAllByTestId('cluster');
    expect(clusters).toHaveLength(1);
    expect(clusters[0]?.textContent).toBe('q-answered');
  });

  it('renders OQs after answer cycle at correct ordinal (no desync)', () => {
    state.selectedAgentId = { 'sess-1': 'agent-1' };
    transcriptItems.current = [
      { kind: 'user_text', key: 'u0', text: 'hi', at: '2026-06-13T00:00:00.000Z' },
      { kind: 'assistant_text', key: 'a0', text: 'asking first q' },
      { kind: 'oq_answer', key: 'oq-a-1' },
      { kind: 'assistant_text', key: 'a1', text: 'asking second q' },
    ];
    answeredQuestions.current = [
      {
        id: 'q1',
        createdByAgentId: 'agent-1',
        turnOrdinal: 1,
        status: 'answered',
        createdAt: '2026-06-13T00:00:01.000Z',
      },
    ];
    openQuestions.current = [
      {
        id: 'q2',
        createdByAgentId: 'agent-1',
        turnOrdinal: 2,
        status: 'open',
        createdAt: '2026-06-13T00:00:02.000Z',
      },
    ];

    render(<ChatView session={session} />);

    const clusters = screen.getAllByTestId('cluster');
    expect(clusters).toHaveLength(2);
    expect(clusters.map((c) => c.textContent)).toEqual(['q1', 'q2']);
  });

  it('stays aligned across multiple answer cycles (no cumulative drift)', () => {
    state.selectedAgentId = { 'sess-1': 'agent-1' };
    transcriptItems.current = [
      { kind: 'user_text', key: 'u0', text: 'hi', at: '2026-06-13T00:00:00.000Z' },
      { kind: 'assistant_text', key: 'a0', text: 'q1' },
      { kind: 'oq_answer', key: 'oq-a-1' },
      { kind: 'assistant_text', key: 'a1', text: 'q2' },
      { kind: 'oq_answer', key: 'oq-a-2' },
      { kind: 'assistant_text', key: 'a2', text: 'q3' },
    ];
    answeredQuestions.current = [
      {
        id: 'q1',
        createdByAgentId: 'agent-1',
        turnOrdinal: 1,
        status: 'answered',
        createdAt: '2026-06-13T00:00:01.000Z',
      },
      {
        id: 'q2',
        createdByAgentId: 'agent-1',
        turnOrdinal: 2,
        status: 'answered',
        createdAt: '2026-06-13T00:00:02.000Z',
      },
    ];
    openQuestions.current = [
      {
        id: 'q3',
        createdByAgentId: 'agent-1',
        turnOrdinal: 3,
        status: 'open',
        createdAt: '2026-06-13T00:00:03.000Z',
      },
    ];

    render(<ChatView session={session} />);

    const clusters = screen.getAllByTestId('cluster');
    expect(clusters.map((c) => c.textContent)).toEqual(['q1', 'q2', 'q3']);
  });

  it('advances the ordinal on an oq_answer with no matching question bucket', () => {
    state.selectedAgentId = { 'sess-1': 'agent-1' };
    transcriptItems.current = [
      { kind: 'user_text', key: 'u0', text: 'hi', at: '2026-06-13T00:00:00.000Z' },
      { kind: 'assistant_text', key: 'a0', text: 'something' },
      { kind: 'oq_answer', key: 'oq-orphan' },
      { kind: 'assistant_text', key: 'a1', text: 'later question' },
    ];
    openQuestions.current = [
      {
        id: 'q-after-orphan',
        createdByAgentId: 'agent-1',
        turnOrdinal: 2,
        status: 'open',
        createdAt: '2026-06-13T00:00:02.000Z',
      },
    ];

    render(<ChatView session={session} />);

    const clusters = screen.getAllByTestId('cluster');
    expect(clusters).toHaveLength(1);
    expect(clusters[0]?.textContent).toBe('q-after-orphan');
  });
});
