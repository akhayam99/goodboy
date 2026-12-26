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

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { aProject, aSession, aWorkspace } from '@goodboy/types/testing';
import type {
  AgentId,
  IsoDateTime,
  OpenQuestion,
  OpenQuestionId,
  ProviderRunId,
  Session,
  WorkspaceGitStatus,
} from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { ToastProvider } from '../../../../shared/components/Toast';
import { installFakeResizeObserver } from '../../../../test/fakeResizeObserver';
import { stagesNavigationOf } from '../../testing/stagesNavigationOf';
import { StageBoard } from './index';

const workspace = aWorkspace({ name: 'Harborline', slug: 'harborline' });
const project = aProject({ workspaceId: workspace.id, name: 'ledger-core', kind: 'folder' });

const NOW = '2026-10-07T09:00:00.000Z' as IsoDateTime;

const LANES = ['open', 'running', 'in review', 'done', 'archive'] as const;

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const sessionOf = (goal: string, over: Partial<Session> = {}): Session =>
  aSession({ workspaceId: workspace.id, goal, ...over });

const mergedGithub = (number: number) => ({
  fetchedAt: NOW,
  pr: {
    number,
    title: `Change ${number}`,
    url: `https://example.invalid/harborline/pull/${number}`,
    state: 'merged' as const,
    mergeable: null,
    checks: 'success' as const,
    baseBranch: 'main',
    headBranch: `hl/change-${number}`,
    isDraft: false,
    reviewDecision: null,
    body: '',
    updatedAt: NOW,
  },
  linkedIssues: [],
  failedAt: null,
  loading: false,
  error: null,
  detail: null,
  detailFetchedAt: null,
  detailLoading: false,
  detailError: null,
});

const archivedOf = (goal: string): Session =>
  sessionOf(goal, { archivedAt: NOW, state: { kind: 'ended', endedAt: NOW } });

type Seed = {
  readonly active?: ReadonlyArray<Session>;
  readonly done?: ReadonlyArray<Session>;
  readonly archived?: ReadonlyArray<Session> | null;
};

const seed = ({ active = [], done = [], archived = [] }: Seed) => {
  useAppStore.setState({
    workspaces: [workspace],
    projects: [project],
    sessions: [...active, ...done],
    archivedSessions: archived === null ? {} : { [workspace.id]: [...archived] },
    sessionGithub: Object.fromEntries(
      done.map((session, index) => [session.id, mergedGithub(100 + index)]),
    ),
    boardReady: true,
    currentWorkspaceId: workspace.id,
    navigation: stagesNavigationOf({ state: useAppStore.getState(), workspaceId: workspace.id }),
    loadArchivedSessions:
      archived === null ? () => new Promise<void>(() => undefined) : async () => undefined,
  });
};

const mountBoard = (sessions: ReadonlyArray<Session>) =>
  render(
    <ToastProvider>
      <StageBoard workspaceId={workspace.id} sessions={sessions} />
    </ToastProvider>,
  );

const lane = (name: (typeof LANES)[number]): HTMLElement => screen.getByRole('group', { name });

const showArchive = (): void => {
  fireEvent.click(within(lane('archive')).getByRole('button', { name: /^Archive \d+$/ }));
};

const lanesInOrder = (): ReadonlyArray<string> =>
  screen
    .getAllByRole('group')
    .map((group) => group.getAttribute('aria-label') ?? '')
    .filter((name) => (LANES as ReadonlyArray<string>).includes(name));

const boxOf = (width: number): DOMRect =>
  ({
    left: 0,
    top: 0,
    width,
    height: 800,
    right: width,
    bottom: 800,
    x: 0,
    y: 0,
  }) as DOMRect;

const measureBoard = ({ width }: { readonly width: number }) => {
  const observers = installFakeResizeObserver();
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(() => boxOf(width));
  return observers;
};

const openQuestionOf = (session: Session): OpenQuestion => ({
  id: `question-${session.id}` as OpenQuestionId,
  sessionId: session.id,
  createdByAgentId: 'agent-1' as AgentId,
  text: 'Which export format should the settlement file use?',
  suggestedAnswers: [],
  isBlocking: false,
  userAnswer: null,
  status: 'open',
  createdAt: session.createdAt,
});

describe('StageBoard lanes', () => {
  it('always renders four lanes in order with Archive under Done, and no dock', () => {
    const building = sessionOf('Add idempotency keys to the refund endpoint');
    seed({ active: [building], archived: [archivedOf('Update the refund macros for support')] });
    const { container } = mountBoard([building]);

    expect(lanesInOrder()).toEqual([...LANES]);
    expect(container.querySelector('[data-board-dock]')).toBeNull();
    expect(screen.queryByRole('button', { name: /Collapse/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^(Done|Archived), \d+ sessions?$/ })).toBeNull();
  });

  it('gives each lane its own empty line, and no Archive row when nothing is archived', () => {
    const building = sessionOf('Add idempotency keys to the refund endpoint');
    seed({ active: [building] });
    mountBoard([building]);

    expect(within(lane('done')).getByText('Nothing done yet')).toBeDefined();
    expect(screen.queryByRole('group', { name: 'archive' })).toBeNull();
    expect(within(lane('running')).getByText('Nothing running')).toBeDefined();
    expect(within(lane('in review')).getByText('Nothing in review')).toBeDefined();
    expect(within(lane('open')).queryByText('Nothing open')).toBeNull();
  });

  it('hides a zero count in a lane header and shows a real one', () => {
    const building = sessionOf('Add idempotency keys to the refund endpoint');
    const second = sessionOf('Retry webhook delivery with backoff');
    seed({ active: [building, second] });
    mountBoard([building, second]);

    expect(within(lane('open')).getByText('2')).toBeDefined();
    expect(within(lane('done')).queryByText('0')).toBeNull();
  });

  it('shows the Done rows in place and folds Archive to one row with its count', () => {
    const building = sessionOf('Add idempotency keys to the refund endpoint');
    const merged = sessionOf('Bump the lockfile after the security patch');
    const shelved = archivedOf('Update the refund macros for support');
    seed({ active: [building], done: [merged], archived: [shelved] });
    mountBoard([building, merged]);

    expect(within(lane('done')).getByRole('button', { name: merged.goal })).toBeDefined();
    expect(lane('done').querySelector('article')?.getAttribute('data-density')).toBe('row');
    expect(within(lane('archive')).getByText('1')).toBeDefined();
    expect(within(lane('archive')).queryByRole('button', { name: shelved.goal })).toBeNull();

    showArchive();

    within(lane('archive')).getByRole('button', { name: shelved.goal });
    expect(within(lane('archive')).getByRole('button', { name: /Restore/ })).toBeDefined();
    expect(lane('archive').querySelector('article')?.getAttribute('data-density')).toBe('row');

    fireEvent.click(within(lane('archive')).getByRole('button', { name: 'Archive 1' }));

    expect(within(lane('archive')).queryByRole('button', { name: shelved.goal })).toBeNull();
  });

  it('ignores a collapse value an older version stored', () => {
    localStorage.setItem(
      `goodboy:board-collapsed:v1:${workspace.id}`,
      JSON.stringify({ done: true, archived: false }),
    );
    const building = sessionOf('Add idempotency keys to the refund endpoint');
    const merged = sessionOf('Bump the lockfile after the security patch');
    const shelved = archivedOf('Update the refund macros for support');
    seed({ active: [building], done: [merged], archived: [shelved] });
    mountBoard([building, merged]);

    within(lane('done')).getByRole('button', { name: merged.goal });
    expect(within(lane('archive')).queryByRole('button', { name: shelved.goal })).toBeNull();
  });

  it('names Archive without a count until the list answers, then drops an empty one', () => {
    const building = sessionOf('Add idempotency keys to the refund endpoint');
    seed({ active: [building], archived: null });
    mountBoard([building]);

    expect(
      within(lane('archive')).getByRole('status', { name: 'Loading the archive' }),
    ).toBeDefined();
    expect(within(lane('done')).getByText('Nothing done yet')).toBeDefined();

    act(() => useAppStore.setState({ archivedSessions: { [workspace.id]: [] } }));

    expect(screen.queryByRole('group', { name: 'archive' })).toBeNull();
  });

  it('shows a running session with an open question as a yellow card at the top of Running, once', () => {
    const asking = sessionOf('Fix the rounding drift in the settlement export', {
      state: { kind: 'running', runId: 'run-1' as ProviderRunId, startedAt: NOW },
    });
    const working = sessionOf('Nightly reconciliation before the Monday close', {
      state: { kind: 'running', runId: 'run-2' as ProviderRunId, startedAt: NOW },
    });
    seed({ active: [asking, working] });
    useAppStore.setState({ sessionOpenQuestions: { [asking.id]: [openQuestionOf(asking)] } });
    mountBoard([asking, working]);

    expect(screen.queryByRole('region', { name: 'Needs you' })).toBeNull();
    const waiting = within(lane('running')).getByRole('button', {
      name: `Open ${asking.goal}, Which export format should the settlement file use?`,
    });
    expect(within(lane('running')).queryByRole('button', { name: asking.goal })).toBeNull();
    expect(screen.queryByRole('group', { name: 'needs you' })).toBeNull();
    const running = within(lane('running')).getByRole('button', { name: working.goal });
    expect(
      waiting.compareDocumentPosition(running) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it.each([[640], [712], [992], [1152], [2560]])(
    'keeps four lanes and Archive under Done on a %ipx board',
    (width) => {
      const building = sessionOf('Add idempotency keys to the refund endpoint');
      seed({ active: [building], archived: [archivedOf('Update the refund macros for support')] });
      const observers = measureBoard({ width });
      mountBoard([building]);
      act(() => observers.resizeAll());

      const done = lane('done');
      expect(Array.from(done.parentElement?.children ?? [])).toEqual([done, lane('archive')]);
      expect(lanesInOrder()).toEqual([...LANES]);
    },
  );
});

describe('StageBoard sideways scroll', () => {
  const stubExtent = ({
    scrollWidth,
    clientWidth,
  }: {
    scrollWidth: number;
    clientWidth: number;
  }) => {
    Object.defineProperty(HTMLElement.prototype, 'scrollWidth', {
      configurable: true,
      get: () => scrollWidth,
    });
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
      configurable: true,
      get: () => clientWidth,
    });
  };

  const unstubExtent = () => {
    Reflect.deleteProperty(HTMLElement.prototype, 'scrollWidth');
    Reflect.deleteProperty(HTMLElement.prototype, 'clientWidth');
  };

  afterEach(unstubExtent);

  const viewportOf = (): HTMLElement => {
    const viewport = lane('done').closest('[class*="overflow-x-auto"]');
    if (!(viewport instanceof HTMLElement)) {
      throw new Error('the lanes have no horizontal scroller');
    }
    return viewport;
  };

  it('opens on the first lane when the lanes do not fit, and never cuts it', () => {
    const building = sessionOf('Add idempotency keys to the refund endpoint');
    seed({ active: [building] });
    stubExtent({ scrollWidth: 800, clientWidth: 600 });
    const observers = measureBoard({ width: 600 });
    mountBoard([building]);
    act(() => observers.resizeAll());

    expect(lane('open').parentElement?.style.gridTemplateColumns).toMatch(/^repeat\(4,/);
    expect(viewportOf().scrollLeft).toBe(0);
  });

  it('leaves the scroller alone when four lanes fit', () => {
    const building = sessionOf('Add idempotency keys to the refund endpoint');
    seed({ active: [building] });
    stubExtent({ scrollWidth: 1100, clientWidth: 700 });
    const observers = measureBoard({ width: 1100 });
    mountBoard([building]);
    act(() => observers.resizeAll());

    expect(viewportOf().scrollLeft).toBe(0);
  });
});

describe('StageBoard header', () => {
  type Changes = {
    readonly unstaged?: number;
    readonly untracked?: number;
    readonly changed?: number;
  };

  const statusOf = (changes: Changes): WorkspaceGitStatus => ({
    state: 'ready',
    branch: 'main',
    headSubject: 'Bump the lockfile after the security patch',
    upstreamDistance: { kind: 'known', ahead: 0, behind: 0 },
    workingTree: {
      kind: 'known',
      staged: 0,
      unstaged: 0,
      untracked: 0,
      unmerged: 0,
      changed: 0,
      ...changes,
    },
    upstream: 'origin/main',
    inProgress: null,
  });

  it('keeps repo state out of the filter: no dot on its icon, no repositories footer', () => {
    const building = sessionOf('Add idempotency keys to the refund endpoint');
    const repos = ['payments-api', 'notify-relay', 'ledger-core'].map((name) =>
      aProject({ workspaceId: workspace.id, name, kind: 'repo', rootPath: `/tmp/${name}` }),
    );
    seed({ active: [building] });
    useAppStore.setState({
      projects: repos,
      projectGitStatus: {
        [repos[0]?.id ?? '']: statusOf({}),
        [repos[1]?.id ?? '']: statusOf({ unstaged: 1, changed: 1 }),
        [repos[2]?.id ?? '']: statusOf({ untracked: 3, changed: 3 }),
      },
      loadProjectGitStatus: async () => undefined,
    });
    mountBoard([building]);

    expect(document.querySelector('[data-filter-button] [data-count-badge]')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Filter sessions' }));
    const dialog = screen.getByRole('dialog', { name: 'Filter sessions' });
    expect(within(dialog).queryByRole('group', { name: 'Repositories' })).toBeNull();
  });

  it('names the filter in words at the end of the title row', () => {
    const building = sessionOf('Add idempotency keys to the refund endpoint');
    seed({ active: [building] });
    mountBoard([building]);

    const titleRow = document.querySelector('[data-page="board"] [data-slot="pane-title-row"]');
    const filter = screen.getByRole('button', { name: 'Filter sessions' });
    expect(titleRow?.contains(filter)).toBe(true);
    expect(filter.textContent).toBe('Filter');
  });

  it('shows no repo pill while every repo is fine', () => {
    const building = sessionOf('Add idempotency keys to the refund endpoint');
    const repos = ['payments-api', 'ledger-core'].map((name) =>
      aProject({ workspaceId: workspace.id, name, kind: 'repo', rootPath: `/tmp/${name}` }),
    );
    seed({ active: [building] });
    useAppStore.setState({
      projects: repos,
      projectGitStatus: {
        [repos[0]?.id ?? '']: statusOf({}),
        [repos[1]?.id ?? '']: statusOf({}),
      },
      loadProjectGitStatus: async () => undefined,
    });
    mountBoard([building]);

    expect(screen.getByRole('heading', { level: 1, name: 'Board' })).toBeDefined();
    expect(screen.queryByRole('button', { name: /^Repositories/ })).toBeNull();
  });
});

describe('StageBoard selection over every lane', () => {
  const checkboxesIn = (name: (typeof LANES)[number]) =>
    Array.from(
      lane(name).querySelectorAll<HTMLElement>('article[data-select-id] button[aria-pressed]'),
    );

  const doneCards = (count: number): ReadonlyArray<Session> =>
    Array.from({ length: count }, (_, index) =>
      sessionOf(`Ship the settlement change ${index + 1}`),
    );

  const toolbar = (): HTMLElement => screen.getByRole('toolbar');

  it('selects sixty Done cards, draws fifty, and every other card with Select all', () => {
    const building = [sessionOf('Add idempotency keys to the refund endpoint')];
    const done = doneCards(60);
    const shelved = [archivedOf('Update the refund macros for support')];
    seed({ active: building, done, archived: shelved });
    mountBoard([...building, ...done]);

    fireEvent.click(checkboxesIn('open')[0] as HTMLElement, { altKey: true });
    fireEvent.click(screen.getByRole('button', { name: 'Select all 62' }));

    expect(within(toolbar()).getByText('62 selected')).toBeDefined();
    showArchive();
    expect(
      checkboxesIn('done').filter((box) => box.getAttribute('aria-pressed') === 'true'),
    ).toHaveLength(50);
    expect(checkboxesIn('archive')[0]?.getAttribute('aria-pressed')).toBe('true');
  });

  it('extends a Shift range from the Done rows into the Archive rows below them', () => {
    const done = doneCards(3);
    const shelved = [
      archivedOf('Update the refund macros for support'),
      archivedOf('Fix a flaky export test'),
    ];
    seed({ done, archived: shelved });
    const observers = measureBoard({ width: 900 });
    mountBoard(done);
    act(() => observers.resizeAll());
    showArchive();

    const doneBoxes = checkboxesIn('done');
    const archivedBoxes = checkboxesIn('archive');
    fireEvent.click(doneBoxes[1] as HTMLElement, { altKey: true });
    fireEvent.click(archivedBoxes[0] as HTMLElement, { shiftKey: true });

    expect(within(toolbar()).getByText('3 selected')).toBeDefined();
    expect(doneBoxes[0]?.getAttribute('aria-pressed')).toBe('false');
    expect(doneBoxes[1]?.getAttribute('aria-pressed')).toBe('true');
    expect(doneBoxes[2]?.getAttribute('aria-pressed')).toBe('true');
    expect(archivedBoxes[0]?.getAttribute('aria-pressed')).toBe('true');
    expect(archivedBoxes[1]?.getAttribute('aria-pressed')).toBe('false');
  });

  it('offers Archive for the active cards and Restore for the archived ones in one selection', () => {
    const done = doneCards(1);
    const shelved = [archivedOf('Update the refund macros for support')];
    seed({ done, archived: shelved });
    mountBoard(done);
    showArchive();

    fireEvent.click(checkboxesIn('done')[0] as HTMLElement, { altKey: true });
    fireEvent.click(checkboxesIn('archive')[0] as HTMLElement, { metaKey: true });

    expect(within(toolbar()).getByText('2 selected')).toBeDefined();
    expect(within(toolbar()).getByRole('button', { name: 'Archive 1 session' })).toBeDefined();
    expect(within(toolbar()).getByRole('button', { name: 'Restore 1 session' })).toBeDefined();
    expect(within(toolbar()).getByRole('button', { name: 'Delete 2 sessions' })).toBeDefined();
  });
});
