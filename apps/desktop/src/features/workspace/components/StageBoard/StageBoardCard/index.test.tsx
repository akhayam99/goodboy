import type { TooltipProps } from '@goodboy/ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ChevronRight, HelpCircle, Play, type IconGlyph } from '@goodboy/ui/icons';
import { findGlyph } from '@goodboy/ui/icons/testing/findGlyph';
import {
  brandId,
  type IsoDateTime,
  type PullRequestState,
  type SessionAttentionReason,
  type SessionExternalTask,
  type SessionId,
  type PullRequestHost,
  type SessionStage,
  type WorkspaceId,
} from '@goodboy/types';
import { aSession, aWorkflowRun } from '@goodboy/types/testing';
import type { GitlabMergeRequest } from '../../../../integrations/gitlab/client';
import type { BoardNavigation } from '../useBoardNavigation';

type MockDynamicAction = {
  readonly key: string;
  readonly icon: IconGlyph;
  readonly tone: 'primary' | 'warning' | 'danger';
  readonly label: string;
  readonly onClick: () => void;
};

const { state, hooks, openAttention, useDynamicActionsMock } = vi.hoisted(() => ({
  openAttention: vi.fn(async () => undefined),
  state: {
    sessionGithub: {} as Record<string, { pr: PullRequestState | null }>,
    sessionRequests: {} as Record<string, { kind: 'gitlab'; mr: GitlabMergeRequest | null }>,
    sessionExternalTasks: {} as Record<string, ReadonlyArray<SessionExternalTask>>,
    sessionWorktrees: {} as Record<string, ReadonlyArray<string>>,
    sessionProjectMounts: {} as Record<string, ReadonlyArray<unknown>>,
    sessionPins: {} as Record<string, ReadonlyArray<{ id: string; at: number }>>,
    projects: [] as ReadonlyArray<unknown>,
    sessionPhaseRuns: {} as Record<string, ReadonlyArray<unknown>>,
    autoTreeViews: {},
    agentRunHistory: {},
    runRouting: {},
    sessionTelemetry: Object.fromEntries(Array.of<[string, ReadonlyArray<unknown>]>()),
    sessionLoading: Object.fromEntries(Array.of<[string, unknown]>()),
    agentTurnState: {} as Record<string, unknown>,
    reviewDrafts: {} as Record<string, ReadonlyArray<unknown>>,
    sessionOpenQuestions: {} as Record<string, ReadonlyArray<{ status: string }>>,
    phaseTemplates: {} as Record<string, ReadonlyArray<unknown>>,
    sessionWorkflows: {} as Record<string, ReadonlyArray<unknown>>,
    loadReviewDrafts: vi.fn(async () => undefined),
    navigate: vi.fn(),
  },
  hooks: {
    stage: 'building' as SessionStage,
    reason: 'no PR yet',
    addsFact: true,
    attention: null as SessionAttentionReason | null,
    openQuestionCount: 0,
    isRunning: false,
    runningCount: 0,
    agents: [] as ReadonlyArray<unknown>,
    cost: 0,
    host: 'github' as PullRequestHost,
    shortReason: 'none',
    isRealTooltip: false,
    diffs: Array.of<{ additions: number; deletions: number }>(),
  },
  useDynamicActionsMock: vi.fn((): ReadonlyArray<MockDynamicAction> => []),
}));

vi.mock('../../../../../store', async () => ({
  ...(await import('../../../../../store/slices/navigation/place')),
  EMPTY_ARRAY: [] as readonly never[],
  useAppStore: Object.assign(<T,>(selector: (store: typeof state) => T) => selector(state), {
    getState: () => state,
  }),
  useNonResolverStandaloneAgents: () => hooks.agents,
  useSessionCost: () => hooks.cost,
  useSessionRequestHost: () => hooks.host,
  useSessionDiffTotal: () => hooks.diffs[0] ?? null,
  useSessionStageInfo: () => ({
    stage: hooks.stage,
    reason: hooks.reason,
    ...(hooks.shortReason !== 'none' && { shortReason: hooks.shortReason }),
    addsFact: hooks.addsFact,
    attention: hooks.attention,
    prState: null,
    isRunning: hooks.isRunning,
    runningCount: hooks.runningCount,
    openQuestionCount: hooks.openQuestionCount,
  }),
}));

vi.mock('../../../../session/openAttention', () => ({ openAttention }));

vi.mock('./useDynamicActions', () => ({
  useDynamicActions: () => useDynamicActionsMock(),
}));

vi.mock('@goodboy/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@goodboy/ui')>();
  return {
    ...actual,
    StatusDot: () => <span data-testid="status-dot" />,
    Tooltip: ({ content, children }: TooltipProps) =>
      hooks.isRealTooltip ? (
        <actual.Tooltip content={content}>{children}</actual.Tooltip>
      ) : (
        <span data-tooltip={typeof content === 'string' ? content : undefined}>{children}</span>
      ),
  };
});

import { useState } from 'react';
import { useHoverSurface } from '@goodboy/ui';
import { StageBoardCard } from './index';

const SESSION_ID = 'session-1' as SessionId;

const nav = {
  selectCard: vi.fn(),
  openUnreadReply: vi.fn(),
  openIDE: vi.fn(),
  openQuestions: vi.fn(),
  openPullRequest: vi.fn(),
  openReview: vi.fn(),
} satisfies BoardNavigation;

const WORKSPACE_ID = 'workspace-1' as WorkspaceId;
const session = aSession({
  id: SESSION_ID,
  workspaceId: WORKSPACE_ID,
  goal: 'Keep every board card compact',
});

const pullRequest = {
  number: 9484,
  state: 'draft',
} as unknown as PullRequestState;

type MergeRequestParams = {
  readonly state: string;
  readonly draft?: boolean;
};

const mergeRequest = ({
  state: mergeRequestState,
  draft = false,
}: MergeRequestParams): GitlabMergeRequest =>
  ({
    id: 1,
    iid: 12,
    title: 'Cap the retries',
    state: mergeRequestState,
    draft,
  }) as GitlabMergeRequest;

const externalTask = {
  sessionId: SESSION_ID,
  provider: 'linear',
  externalId: 'linear-1',
  identifier: 'GB-123',
  title: 'Compact board cards',
} as SessionExternalTask;

beforeEach(() => {
  state.sessionGithub = {};
  state.sessionRequests = {};
  state.sessionExternalTasks = {};
  state.sessionWorktrees = {};
  state.sessionProjectMounts = {};
  state.sessionPins = {};
  state.projects = [];
  state.sessionPhaseRuns = {};
  state.agentTurnState = {};
  state.reviewDrafts = {};
  state.sessionOpenQuestions = {};
  state.phaseTemplates = {};
  state.sessionWorkflows = {};
  state.loadReviewDrafts.mockClear();
  state.navigate.mockClear();
  useDynamicActionsMock.mockReset();
  useDynamicActionsMock.mockReturnValue([]);
  nav.selectCard.mockClear();
  nav.openPullRequest.mockClear();
  hooks.stage = 'building';
  hooks.reason = 'no PR yet';
  hooks.addsFact = true;
  hooks.attention = null;
  hooks.openQuestionCount = 0;
  hooks.isRunning = false;
  hooks.runningCount = 0;
  hooks.agents = [];
  hooks.cost = 0;
  hooks.host = 'github';
  hooks.shortReason = 'none';
  hooks.isRealTooltip = false;
  hooks.diffs = [];
});

afterEach(cleanup);

const movedTwoHoursAgo = aSession({
  ...session,
  updatedAt: brandId<IsoDateTime>({ value: new Date(Date.now() - 7_200_000).toISOString() }),
});

const cardTitle = () => screen.getByRole('button', { name: session.goal });

type SlotParams = { readonly name: 'card-meta' | 'card-now' | 'card-facts' | 'card-workers' };

const slotOf = ({ name }: SlotParams) =>
  screen.getByRole('article').querySelector(`[data-slot="${name}"]`);

const dots = () => screen.queryAllByTestId('status-dot');

type ElementOfParams = { readonly node: Element | null };

const elementOf = ({ node }: ElementOfParams): Element => {
  if (node === null) {
    throw new Error('expected the element to be drawn');
  }
  return node;
};

describe('StageBoardCard layout', () => {
  it('puts the title first, in full, then where it runs, with no edge line and no tooltip', () => {
    state.sessionProjectMounts = {
      [SESSION_ID]: [{ projectId: 'project-1', mountName: 'payments-api', branch: 'ak/retry' }],
    };
    render(<StageBoardCard session={session} nav={nav} />);
    const card = screen.getByRole('article');
    const title = screen.getByText(session.goal);
    expect(title.className).toContain('line-clamp-6');
    expect(title.className).toContain('text-ui');
    expect(cardTitle().closest('[data-tooltip]')).toBeNull();
    const meta = elementOf({ node: slotOf({ name: 'card-meta' }) });
    expect(
      cardTitle().compareDocumentPosition(meta) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.queryByTestId('tone-bar')).toBeNull();
    expect(card.getAttribute('data-density')).toBe('card');
  });

  it('says nothing under the title when nothing happens: no reason, no progress, no chevron', () => {
    hooks.addsFact = false;
    render(<StageBoardCard session={session} nav={nav} />);
    expect(screen.queryByText('no PR yet')).toBeNull();
    expect(screen.queryByTestId('session-progress')).toBeNull();
    expect(findGlyph({ root: document, icon: ChevronRight })).toBeNull();
    expect(slotOf({ name: 'card-now' })).toBeNull();
  });

  it('renders a backticked goal as inline code', () => {
    const marked = aSession({ ...session, goal: 'run `/explore` first' });
    render(<StageBoardCard session={marked} nav={nav} />);
    const title = screen.getByText(/run/);
    expect(title.querySelector('code')?.textContent).toBe('/explore');
    expect(title.textContent).not.toContain('`');
  });

  it('names every repository under the title and leaves the branch to the hover card', () => {
    state.sessionProjectMounts = {
      [SESSION_ID]: [
        { projectId: 'project-1', mountName: 'payments-api', branch: 'ak/retry' },
        { projectId: 'project-2', mountName: 'ledger-core', branch: 'ak/ledger' },
      ],
    };
    render(<StageBoardCard session={session} nav={nav} />);
    screen.getByText('payments-api and ledger-core');
    expect(screen.queryByText(/ak\/retry/)).toBeNull();
  });

  it('says when the session last moved next to its repository', () => {
    render(<StageBoardCard session={movedTwoHoursAgo} nav={nav} />);
    expect(slotOf({ name: 'card-meta' })?.textContent).toBe('·2h ago');
  });

  it('drops the age while something happens, since the line below says it', () => {
    hooks.isRunning = true;
    render(<StageBoardCard session={movedTwoHoursAgo} nav={nav} />);
    expect(screen.queryByText('2h ago')).toBeNull();
    screen.getByText('1 agent running');
  });

  it('writes a plain state in words with no dot, and keeps the age', () => {
    hooks.reason = 'draft PR #9484';
    hooks.shortReason = 'draft';
    render(<StageBoardCard session={movedTwoHoursAgo} nav={nav} />);
    expect(slotOf({ name: 'card-now' })?.textContent).toBe('Draft');
    expect(dots()).toHaveLength(0);
    screen.getByText('2h ago');
  });

  it('draws a compact row in one line with the title and its number, nothing else', () => {
    state.sessionProjectMounts = {
      [SESSION_ID]: [{ projectId: 'project-1', mountName: 'payments-api', branch: 'ak/retry' }],
    };
    state.sessionGithub = { [SESSION_ID]: { pr: pullRequest } };
    render(<StageBoardCard session={session} nav={nav} density="row" />);
    const card = screen.getByRole('article');
    expect(card.getAttribute('data-density')).toBe('row');
    expect(slotOf({ name: 'card-now' })).toBeNull();
    expect(slotOf({ name: 'card-meta' })?.textContent).toBe('#9484 draft');
    expect(screen.queryByText('payments-api')).toBeNull();
  });
});

describe('StageBoardCard selection', () => {
  it('offers no selection checkbox at all', () => {
    render(<StageBoardCard session={session} nav={nav} onModifierClick={vi.fn()} />);
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('selects on an alt click instead of opening the session', () => {
    const onModifierClick = vi.fn();
    render(<StageBoardCard session={session} nav={nav} onModifierClick={onModifierClick} />);
    fireEvent.click(cardTitle(), { altKey: true });
    expect(onModifierClick).toHaveBeenCalledWith(SESSION_ID, expect.anything());
    expect(nav.selectCard).not.toHaveBeenCalled();
  });

  it('selects from the keyboard with alt and Enter', () => {
    const onModifierClick = vi.fn();
    render(<StageBoardCard session={session} nav={nav} onModifierClick={onModifierClick} />);
    const card = cardTitle();
    expect(card.getAttribute('aria-keyshortcuts')).toBe('Alt+Enter Shift+Enter Shift+F10');
    fireEvent.keyDown(card, { key: 'Enter', altKey: true });
    expect(onModifierClick).toHaveBeenCalledWith(SESSION_ID, expect.anything());
    expect(nav.selectCard).not.toHaveBeenCalled();
  });

  it('opens the session on a plain Enter', () => {
    render(<StageBoardCard session={session} nav={nav} onModifierClick={vi.fn()} />);
    fireEvent.keyDown(cardTitle(), { key: 'Enter' });
    expect(nav.selectCard).toHaveBeenCalledWith(session);
  });

  it('exposes the id the lasso hit-tests against', () => {
    render(<StageBoardCard session={session} nav={nav} />);
    expect(screen.getByRole('article').getAttribute('data-select-id')).toBe(SESSION_ID);
  });

  it('keeps the title as the only card button and its actions as siblings', () => {
    render(<StageBoardCard session={session} nav={nav} />);
    const card = screen.getByRole('article');
    const buttons = within(card).getAllByRole('button');
    expect(buttons.filter((button) => button.contains(cardTitle()))).toEqual([cardTitle()]);
    expect(buttons.every((button) => button === cardTitle() || !cardTitle().contains(button))).toBe(
      true,
    );
    expect(card.getAttribute('role')).toBeNull();
  });

  it('routes a modifier click on the card to selection instead of navigation', () => {
    const onModifierClick = vi.fn();
    render(<StageBoardCard session={session} nav={nav} onModifierClick={onModifierClick} />);
    fireEvent.click(cardTitle(), { metaKey: true });
    expect(onModifierClick).toHaveBeenCalledWith(SESSION_ID, expect.anything());
    expect(nav.selectCard).not.toHaveBeenCalled();
  });

  it('navigates on a plain click even when selection is available', () => {
    render(<StageBoardCard session={session} nav={nav} onModifierClick={vi.fn()} />);
    fireEvent.click(cardTitle());
    expect(nav.selectCard).toHaveBeenCalledWith(session);
  });
});

describe('StageBoardCard says one thing about now', () => {
  it('puts an open question first, above a failed check and running work, with one dot', () => {
    hooks.openQuestionCount = 2;
    hooks.isRunning = true;
    render(<StageBoardCard session={session} nav={nav} />);
    expect(slotOf({ name: 'card-now' })?.textContent).toBe('2 questions for you');
    expect(slotOf({ name: 'card-now' })?.getAttribute('data-tone')).toBe('warning');
    expect(dots()).toHaveLength(1);
  });

  it('marks a failed check red and still names the pull request', () => {
    hooks.attention = 'ci-failed';
    state.sessionGithub = { [SESSION_ID]: { pr: pullRequest } };
    render(<StageBoardCard session={session} nav={nav} />);
    expect(slotOf({ name: 'card-now' })?.textContent).toBe('Checks failed');
    expect(slotOf({ name: 'card-now' })?.getAttribute('data-tone')).toBe('danger');
    screen.getByText('#9484 draft');
  });

  it('opens the pull request from its number, never the session', () => {
    state.sessionGithub = { [SESSION_ID]: { pr: pullRequest } };
    render(<StageBoardCard session={session} nav={nav} />);
    const number = screen.getByRole('button', { name: 'Open pull request 9484 draft' });
    expect(number.textContent).toBe('#9484 draft');
    fireEvent.click(number);
    expect(nav.openPullRequest).toHaveBeenCalledWith(session);
    expect(nav.selectCard).not.toHaveBeenCalled();
  });

  it.each([
    ['opened', false, 'open'],
    ['opened', true, 'draft'],
    ['merged', false, 'merged'],
    ['closed', false, 'closed'],
  ])('names a GitLab merge request that is %s with draft %s', (mrState, draft, word) => {
    hooks.host = 'gitlab';
    state.sessionRequests = {
      [SESSION_ID]: { kind: 'gitlab', mr: mergeRequest({ state: mrState, draft }) },
    };
    render(<StageBoardCard session={session} nav={nav} />);
    const number = screen.getByRole('button', { name: `Open merge request 12 ${word}` });
    expect(number.textContent).toBe(draft ? '!12 draft' : '!12');
    expect(number.querySelector('[data-request-state]')?.getAttribute('data-request-state')).toBe(
      word,
    );
    fireEvent.click(number);
    expect(nav.openPullRequest).toHaveBeenCalledWith(session);
  });

  it('adds one line with the size of the change and its checks, each in its colour', () => {
    hooks.diffs = [{ additions: 142, deletions: 37 }];
    state.sessionGithub = {
      [SESSION_ID]: { pr: { ...pullRequest, state: 'open', checks: 'success' } },
    };
    render(<StageBoardCard session={session} nav={nav} />);
    const facts = slotOf({ name: 'card-facts' });
    expect(facts?.textContent).toBe('+142-37Checks passed');
    expect(facts?.querySelector('[data-checks]')?.getAttribute('data-checks')).toBe('passed');
  });

  it('stays short with nothing to count, and once the pull request merged', () => {
    state.sessionGithub = {
      [SESSION_ID]: { pr: { ...pullRequest, state: 'merged', checks: 'success' } },
    };
    render(<StageBoardCard session={session} nav={nav} />);
    expect(slotOf({ name: 'card-facts' })).toBeNull();
  });

  it('names who is at work, with the provider it runs on', () => {
    hooks.isRunning = true;
    hooks.runningCount = 1;
    state.sessionPhaseRuns = {
      [SESSION_ID]: [
        { id: 'agent-1', kind: 'implementer', status: 'running', providerOverride: 'codex' },
      ],
    };
    render(<StageBoardCard session={session} nav={nav} />);
    expect(slotOf({ name: 'card-now' })?.textContent).toContain('Implementer running');
    expect(slotOf({ name: 'card-workers' })?.textContent).toBe('Codex');
  });

  it('says running once: one dot and how many agents', () => {
    hooks.stage = 'running';
    hooks.isRunning = true;
    hooks.runningCount = 2;
    render(<StageBoardCard session={session} nav={nav} />);
    expect(slotOf({ name: 'card-now' })?.textContent).toBe('2 agents running');
    expect(slotOf({ name: 'card-now' })?.getAttribute('data-tone')).toBe('info');
    expect(dots()).toHaveLength(1);
  });

  it('adds no line while the host has not answered', () => {
    hooks.reason = 'checking GitHub';
    hooks.shortReason = '';
    render(<StageBoardCard session={session} nav={nav} />);
    expect(slotOf({ name: 'card-now' })).toBeNull();
  });

  it('keeps an archived card to its pull request, never a live line', () => {
    hooks.openQuestionCount = 1;
    hooks.isRunning = true;
    render(<StageBoardCard session={session} nav={nav} archived density="row" />);
    expect(slotOf({ name: 'card-now' })).toBeNull();
    expect(dots()).toHaveLength(0);
  });
});

describe('StageBoardCard actions', () => {
  it('keeps session details navigation only on the card body and keyboard', () => {
    render(<StageBoardCard session={session} nav={nav} />);
    const card = cardTitle();
    expect(screen.queryByLabelText('Open session details')).toBeNull();
    fireEvent.click(card);
    fireEvent.keyDown(card, { key: 'Enter' });
    expect(nav.selectCard).toHaveBeenCalledTimes(2);
  });

  it('writes the first action as the line when nothing else happens, and runs it on a press', () => {
    hooks.addsFact = false;
    const mount = vi.fn();
    useDynamicActionsMock.mockReturnValue([
      {
        key: 'mount:p',
        icon: HelpCircle,
        tone: 'warning',
        label: 'Mount ledger-core',
        onClick: mount,
      },
      { key: 'run', icon: Play, tone: 'primary', label: 'run next step', onClick: vi.fn() },
    ]);
    render(<StageBoardCard session={session} nav={nav} />);

    fireEvent.click(screen.getByRole('button', { name: 'Mount ledger-core' }));
    expect(mount).toHaveBeenCalledTimes(1);
    expect(nav.selectCard).not.toHaveBeenCalled();
    expect(screen.getByLabelText('run next step').hasAttribute('data-highlighted')).toBe(false);
  });

  it('draws no menu glyph on the card: the lifecycle menu is its right click', () => {
    render(<StageBoardCard session={session} nav={nav} />);
    expect(screen.queryByRole('button', { name: 'Session actions' })).toBeNull();
    expect(screen.getByRole('article').querySelector('.opacity-0')).toBeNull();
  });

  it('shows restore as the one visible action on an archived card', () => {
    render(<StageBoardCard session={session} nav={nav} archived density="row" />);
    const restore = screen.getByLabelText('Restore');
    expect(restore.className).not.toContain('opacity-0');
    const group = screen.getByRole('group', { name: 'Session quick actions' });
    expect(group.contains(restore)).toBe(true);
  });

  it('keeps Restore busy until the session is back and restores it once', async () => {
    let finish: () => void = () => undefined;
    const onRestore = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    render(
      <StageBoardCard session={session} nav={nav} archived density="row" onRestore={onRestore} />,
    );

    const restore = screen.getByLabelText('Restore');
    fireEvent.click(restore);
    expect(restore.getAttribute('aria-busy')).toBe('true');
    fireEvent.click(restore);
    expect(onRestore).toHaveBeenCalledTimes(1);

    await act(async () => {
      finish();
    });
    expect(restore.getAttribute('aria-busy')).toBeNull();
  });

  it('hands its own element to the hover card on enter and lets go on leave', () => {
    const onHoverEnter = vi.fn();
    const onHoverLeave = vi.fn();
    render(
      <StageBoardCard
        session={session}
        nav={nav}
        onHoverEnter={onHoverEnter}
        onHoverLeave={onHoverLeave}
      />,
    );
    const card = screen.getByRole('article');
    fireEvent.mouseEnter(card);
    expect(onHoverEnter).toHaveBeenCalledWith({ sessionId: SESSION_ID, anchor: card });
    fireEvent.mouseLeave(card);
    expect(onHoverLeave).toHaveBeenCalled();
  });

  it('pauses the hover card while the pointer is on the quick action and resumes after', () => {
    const onHoverEnter = vi.fn();
    const onHoverLeave = vi.fn();
    render(
      <StageBoardCard
        session={session}
        nav={nav}
        archived
        density="row"
        onHoverEnter={onHoverEnter}
        onHoverLeave={onHoverLeave}
      />,
    );
    const group = screen.getByRole('group', { name: 'Session quick actions' });
    const slot = elementOf({ node: group.parentElement });

    fireEvent.mouseEnter(slot);
    expect(onHoverLeave).toHaveBeenCalledTimes(1);
    fireEvent.mouseLeave(slot);
    expect(onHoverEnter).toHaveBeenCalledWith({
      sessionId: SESSION_ID,
      anchor: screen.getByRole('article'),
    });
  });

  it('lets go of the hover card when it unmounts under the pointer', () => {
    const onHoverEnter = vi.fn();
    const onHoverLeave = vi.fn();
    const { unmount } = render(
      <StageBoardCard
        session={session}
        nav={nav}
        onHoverEnter={onHoverEnter}
        onHoverLeave={onHoverLeave}
      />,
    );
    fireEvent.mouseEnter(screen.getByRole('article'));
    unmount();

    expect(onHoverLeave).toHaveBeenCalledTimes(1);
  });

  it('does not touch the hover card when a card it never entered unmounts', () => {
    const onHoverLeave = vi.fn();
    const { unmount } = render(
      <StageBoardCard session={session} nav={nav} onHoverLeave={onHoverLeave} />,
    );
    unmount();

    expect(onHoverLeave).not.toHaveBeenCalled();
  });

  it('leaves the hover card armed over the line, the card carries its words', () => {
    hooks.isRunning = true;
    const onHoverLeave = vi.fn();
    render(<StageBoardCard session={session} nav={nav} onHoverLeave={onHoverLeave} />);

    fireEvent.mouseEnter(elementOf({ node: slotOf({ name: 'card-now' }) }));

    expect(onHoverLeave).not.toHaveBeenCalled();
  });

  it('opens the hover card on keyboard focus of the title and closes it on blur', () => {
    const onHoverEnter = vi.fn();
    const onHoverLeave = vi.fn();
    render(
      <StageBoardCard
        session={session}
        nav={nav}
        onHoverEnter={onHoverEnter}
        onHoverLeave={onHoverLeave}
      />,
    );
    act(() => cardTitle().focus());
    expect(onHoverEnter).toHaveBeenCalledWith({
      sessionId: SESSION_ID,
      anchor: screen.getByRole('article'),
    });
    act(() => cardTitle().blur());
    expect(onHoverLeave).toHaveBeenCalled();
  });
});

describe('StageBoardCard with a reason', () => {
  it('writes the reason in words and makes the words the thing that opens its place', () => {
    hooks.stage = 'attention';
    hooks.attention = 'changes-requested';
    render(<StageBoardCard session={session} nav={nav} />);

    fireEvent.click(screen.getByLabelText('Changes requested', { selector: 'button' }));
    expect(openAttention).toHaveBeenCalledWith({ session, reason: 'changes-requested' });
    expect(nav.selectCard).not.toHaveBeenCalled();
  });

  it('makes the question word the button when the first action answers that question', () => {
    hooks.stage = 'attention';
    hooks.attention = 'open-question';
    const answer = vi.fn();
    useDynamicActionsMock.mockReturnValue([
      { key: 'questions', icon: HelpCircle, tone: 'warning', label: 'Answer now', onClick: answer },
    ]);
    render(<StageBoardCard session={session} nav={nav} />);

    expect(screen.queryByLabelText('Answer now')).toBeNull();
    expect(screen.queryByRole('group', { name: 'Session quick actions' })).toBeNull();
    fireEvent.click(screen.getByLabelText('1 question for you', { selector: 'button' }));
    expect(answer).toHaveBeenCalledTimes(1);
    expect(nav.selectCard).not.toHaveBeenCalled();
  });

  it('keeps a round button for an action the reason word does not name', () => {
    hooks.stage = 'attention';
    hooks.attention = 'open-question';
    useDynamicActionsMock.mockReturnValue([
      { key: 'run', icon: Play, tone: 'primary', label: 'Continue', onClick: vi.fn() },
    ]);
    render(<StageBoardCard session={session} nav={nav} />);

    screen.getByLabelText('Continue', { selector: 'button' });
    fireEvent.click(screen.getByLabelText('1 question for you', { selector: 'button' }));
    expect(openAttention).toHaveBeenCalledWith({ session, reason: 'open-question' });
  });

  it('draws no reason button outside the lane', () => {
    hooks.stage = 'building';
    hooks.attention = 'changes-requested';
    render(<StageBoardCard session={session} nav={nav} />);

    expect(screen.queryByLabelText('Changes requested', { selector: 'button' })).toBeNull();
  });
});

describe('StageBoardCard facts moved to the hover card', () => {
  it('carries its age but no cost, agent count, issue chips, Auto chip, pin or draft chip', () => {
    hooks.agents = [{}, {}];
    hooks.cost = 1.25;
    state.sessionExternalTasks = { [SESSION_ID]: [externalTask] };
    state.sessionPins = { [WORKSPACE_ID]: [{ id: SESSION_ID, at: 1 }] };
    state.sessionPhaseRuns = {
      [SESSION_ID]: [
        { id: 'agent-1', name: 'pr review', kind: 'pr-reviewer', status: 'completed' },
      ],
    };
    state.reviewDrafts = { [SESSION_ID]: [{ id: 'draft-1', status: 'draft' }] };
    const updated = aSession({
      ...session,
      updatedAt: new Date(Date.now() - 7_200_000).toISOString() as IsoDateTime,
      workflowRuns: [aWorkflowRun({ autoRun: true })],
    });
    render(<StageBoardCard session={updated} nav={nav} />);
    screen.getByText('2h ago');
    expect(screen.queryByText('$1.25')).toBeNull();
    expect(screen.queryByLabelText('2 agents')).toBeNull();
    expect(screen.queryByLabelText('GB-123 from Linear')).toBeNull();
    expect(screen.queryByLabelText('Autopilot')).toBeNull();
    expect(screen.queryByRole('img', { name: 'Pinned' })).toBeNull();
    expect(screen.queryByText(/draft comment/)).toBeNull();
  });
});

const CardWithSurface = () => {
  const [isOpen, setIsOpen] = useState(false);
  useHoverSurface({ isActive: isOpen });
  return (
    <StageBoardCard
      session={session}
      nav={nav}
      onHoverEnter={() => setIsOpen(true)}
      onHoverLeave={() => setIsOpen(false)}
    />
  );
};

const wait = (ms: number) => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};

const tooltips = () => document.querySelectorAll('[role="tooltip"]');

describe('StageBoardCard with the real tooltip beside the hover card', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    hooks.isRealTooltip = true;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows no title tooltip while the hover card is open', () => {
    render(<CardWithSurface />);
    fireEvent.mouseEnter(screen.getByRole('article'));
    fireEvent.mouseEnter(cardTitle());
    wait(1000);

    expect(tooltips()).toHaveLength(0);
  });
});
