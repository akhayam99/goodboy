import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type {
  IsoDateTime,
  MeetingRecorderSnapshot,
  Session,
  SessionId,
  Workspace,
  WorkspaceId,
} from '@goodboy/types';

type Attention = {
  count: number;
  quietCount: number;
  tone: 'danger' | 'warning' | null;
  countedIds: ReadonlyArray<string>;
  reasons: ReadonlyArray<string>;
  quietReasons: ReadonlyArray<string>;
  countedSessions: ReadonlyArray<Session>;
};

const { currentWorkspace, hooks, store, noAttention } = vi.hoisted(() => {
  const noAttention = (): Attention => ({
    count: 0,
    quietCount: 0,
    tone: null,
    countedIds: [],
    reasons: [],
    quietReasons: [],
    countedSessions: [],
  });
  const noRecorder = (): MeetingRecorderSnapshot | null => null;
  const workspace = {
    id: 'ws-1' as WorkspaceId,
    name: 'Harborline',
    slug: 'harborline',
    overrides: {
      defaultProviderId: null,
      defaultBranchPrefix: null,
      defaultVerbosity: null,
      providerBindings: null,
      taskModels: null,
      roleModels: null,
      parallelAgents: null,
      providerPool: null,
      attributionFooter: null,
      replyVoice: null,
      replyStyleNote: null,
      replyTemplateFixed: null,
      replyTemplateNoChange: null,
      resolveOnGithub: null,
      resolveCommitStyle: null,
      afterMerge: null,
      defaultBranchTemplate: null,
    },
    createdAt: '2026-08-02T08:00:00.000Z' as IsoDateTime,
    updatedAt: '2026-08-02T08:00:00.000Z' as IsoDateTime,
  } satisfies Workspace;
  return {
    noAttention,
    currentWorkspace: workspace,
    hooks: {
      sessions: [] as ReadonlyArray<Session>,
      groups: [] as ReadonlyArray<{
        readonly key: string;
        readonly sessions: ReadonlyArray<Session>;
      }>,
      attention: noAttention(),
      recorder: noRecorder(),
    },
    store: {
      setCurrentSession: vi.fn(async () => undefined),
      setActiveLens: vi.fn(),
      cancelScript: vi.fn(async () => undefined),
      currentWorkspaceId: workspace.id,
      monitorSnapshot: null,
      projectScripts: {} as Record<string, ReadonlyArray<never>>,
      projects: [] as ReadonlyArray<never>,
      scriptRuns: {} as Record<string, never>,
      sessions: [] as ReadonlyArray<Session>,
      archivedSessions: {} as Record<string, ReadonlyArray<Session>>,
      providers: [] as ReadonlyArray<never>,
      providerLimits: {},
      hostReachability: {},
      navigation: {},
      currentSessionId: null,
      appStudio: null,
      sessionDrafts: {},
      chatStreams: {},
      unreadChatIds: [],
      back: vi.fn(),
      forward: vi.fn(),
      goToHistory: vi.fn(),
      navigate: vi.fn(),
      closeStudio: vi.fn(),
    },
  };
});

vi.mock('../../../store', () => ({
  EMPTY_ARRAY: [],
  useCurrentWorkspace: () => currentWorkspace,
  useWorkspaces: () => (currentWorkspace === null ? [] : [currentWorkspace]),
  useHasUnreadElsewhere: () => false,
  useAttentionElsewhere: () => ({ count: 0, tone: null }),
  useSessions: () => hooks.sessions,
  useStageGroupedSessions: () => hooks.groups,
  useWorkspaceAttention: () => hooks.attention,
  useSessionStageInfo: () => ({ stage: 'attention', reason: 'Needs attention', attention: null }),
  useAppStore: Object.assign(<T,>(selector: (state: typeof store) => T) => selector(store), {
    getState: () => store,
  }),
  BOARD_PLACE: { at: 'board' },
}));

vi.mock('../../../features/meeting-recorder/hooks/useMeetingRecorder', () => ({
  useMeetingRecorder: () => ({
    snapshot: hooks.recorder,
    receivedAt: Number.MAX_SAFE_INTEGER,
  }),
}));

vi.mock('../../../features/notifications/components/NotificationCenter', () => ({
  NotificationCenter: () => <span data-testid="notification-center" />,
}));

vi.mock('../../../features/companion/hooks/useCompanionLink', () => ({
  useCompanionLink: () => ({ isShown: false, link: { state: 'none', phone: null }, fault: null }),
}));

vi.mock('../../../features/workspace/components/RepoEntry', () => ({
  RepoEntry: () => <span data-testid="repo-entry" />,
}));

vi.mock('../../../features/workspace/components/FolderGitWatch', () => ({
  FolderGitWatch: () => null,
}));

beforeEach(() => {
  hooks.sessions = [];
  hooks.groups = [];
  hooks.attention = noAttention();
  hooks.recorder = null;
  store.setCurrentSession.mockClear();
});

afterEach(cleanup);

import { AppTopBar } from './index';
import { OPEN_COMMAND_PALETTE_EVENT } from '../../../features/onboarding/openCommandPaletteEvent';
import { shortcutGlyphs } from '../../../shared/keyboard/registry';

const ATTENTION_SESSION = {
  id: 'session-1' as SessionId,
  goal: 'Review the failing checks',
} as unknown as Session;

const renderBar = () => render(<AppTopBar onOpenScript={vi.fn()} />);

const zones = (container: HTMLElement) =>
  Array.from(container.querySelector('[data-tauri-drag-region]')?.children ?? []);

describe('AppTopBar', () => {
  it('seats search, pen and Sessions on the left and the live state on the right in one row that drags the window', () => {
    const { container } = renderBar();
    const bar = container.querySelector('[data-tauri-drag-region]');
    const children = zones(container);

    expect(bar?.getAttribute('data-tauri-drag-region')).toBe('deep');
    expect(children).toHaveLength(3);
    expect(children[0]?.contains(screen.getByRole('button', { name: 'Sessions' }))).toBe(true);
    expect(screen.queryByLabelText('Switch workspace: Harborline')).toBeNull();
    expect(children[0]?.contains(screen.getByRole('button', { name: /^Search/ }))).toBe(true);
    expect(children[2]?.contains(screen.getByRole('button', { name: 'New session' }))).toBe(true);
  });

  it('puts the command center where the logo was, opening the palette and teaching its chord', () => {
    renderBar();
    const spy = vi.fn();
    window.addEventListener(OPEN_COMMAND_PALETTE_EVENT, spy);

    const center = screen.getByRole('button', {
      name: `Search or run (${shortcutGlyphs('palette.open')})`,
    });
    fireEvent.click(center);

    expect(spy).toHaveBeenCalledOnce();
    expect(center.querySelector('input')).toBeNull();
    expect(screen.queryByRole('img', { name: 'Goodboy' })).toBeNull();
    window.removeEventListener(OPEN_COMMAND_PALETTE_EVENT, spy);
  });

  it('narrows the command center on its own width and keeps the chord at every width', () => {
    renderBar();

    const center = screen.getByRole('button', { name: /^Search/ });
    expect(center.className).toContain('@min-chrome-labels/topbar:w-50');
    expect(center.className).toContain('@min-chrome-wide/topbar:w-70');
    expect(center.querySelector('kbd')?.className).not.toContain('hidden');
  });

  it('clusters Back and Forward by the search and holds no destination, the column does', () => {
    const { container } = renderBar();
    const center = zones(container)[0] as HTMLElement;

    const cluster = center.querySelector('[data-nav-cluster]') as HTMLElement;
    expect(cluster).not.toBeNull();
    expect(
      cluster.compareDocumentPosition(screen.getByRole('button', { name: /^Search/ })) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Board' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Chat' })).toBeNull();
    expect(screen.queryByRole('button', { name: /sidebar \(/ })).toBeNull();
  });

  it('seats Now, the bell, the tools slot and New session on the right, with no spend beside them', () => {
    hooks.groups = [{ key: 'running', sessions: [ATTENTION_SESSION] }];
    const { container } = renderBar();
    const right = zones(container)[2] as HTMLElement;
    const now = screen.getByRole('button', { name: /running/ });
    const bell = screen.getByTestId('notification-center');
    const tools = container.querySelector('[data-header-tools]');
    const create = screen.getByRole('button', { name: 'New session' });

    expect(right.contains(now)).toBe(true);
    expect(right.lastElementChild).toBe(create);
    expect(now.compareDocumentPosition(bell) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(tools).not.toBeNull();
    expect(
      bell.compareDocumentPosition(tools ?? bell) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      (tools ?? create).compareDocumentPosition(create) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Spend/ })).toBeNull();
    expect(screen.queryByRole('toolbar', { name: 'Provider usage' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Impact' })).toBeNull();
  });

  it('reads Search or run beside the palette chord and holds no theme switch', () => {
    renderBar();

    const center = screen.getByRole('button', { name: /^Search or run \(/ });
    expect(center.textContent).toContain('Search or run');
    expect(screen.queryByRole('button', { name: /theme/i })).toBeNull();
  });

  it('keeps needs you out of the Now chip, which counts only what runs', () => {
    hooks.groups = [{ key: 'running', sessions: [ATTENTION_SESSION] }];
    const { container, rerender } = renderBar();
    expect(container.querySelector('[data-now-needs-you]')).toBeNull();

    hooks.attention = {
      count: 2,
      quietCount: 0,
      tone: 'warning',
      countedIds: ['a', 'b'],
      reasons: ['1 question for you'],
      quietReasons: [],
      countedSessions: [ATTENTION_SESSION, ATTENTION_SESSION],
    };
    rerender(<AppTopBar onOpenScript={vi.fn()} />);

    const right = zones(container)[2];
    const now = screen.getByRole('button', { name: '1 session running' });
    expect(right?.contains(now)).toBe(true);
    expect(container.querySelector('[data-now-needs-you]')).toBeNull();
    expect(screen.queryByText(/need you/)).toBeNull();
  });

  it('keeps the brand and a workspace gear out of the bar', () => {
    renderBar();

    expect(screen.queryByRole('button', { name: 'Workspace settings' })).toBeNull();
    expect(screen.queryByText('Goodboy')).toBeNull();
    expect(screen.queryByRole('button', { name: /^open settings/i })).toBeNull();
    expect(screen.queryByTestId('update-indicator')).toBeNull();
  });

  it('writes no Idle word when nothing runs: a quiet ring, with no spend beside it', () => {
    renderBar();

    expect(screen.queryByRole('button', { name: /need|^\d+ session/ })).toBeNull();
    expect(screen.queryByText('Idle')).toBeNull();
    expect(screen.getByRole('button', { name: 'Nothing is running' })).toBeDefined();
    expect(screen.queryByRole('button', { name: /^Spend/ })).toBeNull();
  });

  it('leaves Needs you to the Board badge: no count and no dot on the bar', () => {
    hooks.attention = {
      count: 2,
      quietCount: 0,
      tone: 'warning',
      countedIds: ['a', 'b'],
      reasons: ['1 question for you'],
      quietReasons: [],
      countedSessions: [ATTENTION_SESSION, ATTENTION_SESSION],
    };
    const { container } = renderBar();
    const right = zones(container)[2];
    const left = zones(container)[0];

    expect(right?.textContent).not.toContain('Needs you');
    expect(screen.queryByText('Idle')).toBeNull();
    expect(left?.querySelector('[data-sessions-needs-you]')).toBeNull();
    expect(screen.getByRole('button', { name: 'Sessions' }).getAttribute('aria-label')).toBe(
      'Sessions',
    );
    screen.getByTestId('notification-center');
  });

  it('drops the signal words below chrome-labels, keeping the count', () => {
    hooks.groups = [{ key: 'running', sessions: [ATTENTION_SESSION] }];
    renderBar();

    expect(screen.getByText('running').className).toContain('@min-chrome-labels/topbar:inline');
    expect(screen.getByText('1').className).not.toContain('hidden');
  });

  it.each([1024, 1280])(
    'shows a live call as a state of the Now chip at %i wide, with Sessions kept and no new pill',
    (width) => {
      Object.defineProperty(window, 'innerWidth', { value: width, configurable: true });
      hooks.groups = [{ key: 'running', sessions: [ATTENTION_SESSION] }];
      hooks.recorder = {
        state: 'recording',
        revision: 4,
        meetingKey: 'harborline-sync',
        elapsedMs: 724_000,
        mic: 'capturing',
        system: 'capturing',
        failure: null,
        notice: null,
        hasHeardCall: true,
        engine: 'ready',
        segmentCount: 0,
        isCaptureAvailable: true,
        isMicPaused: false,
        pauseCause: null,
        leaveEndAt: null,
        leftAt: null,
        rejoinUntil: null,
        keepGoingUntil: null,
      };
      const { container } = renderBar();
      const now = screen.getByRole('button', { name: /^1 session running, Transcribing 12:04$/ });

      expect(zones(container)[0]?.contains(screen.getByRole('button', { name: 'Sessions' }))).toBe(
        true,
      );
      expect(zones(container)[2]?.contains(now)).toBe(true);
      expect(now.querySelector('[data-now-transcribing]')?.textContent).toContain('12:04');
      expect(screen.getAllByRole('button', { name: /Transcribing/ })).toHaveLength(1);
    },
  );

  it('shows a live call alone as the Now chip, and not at all once it is over', () => {
    hooks.recorder = {
      state: 'paused',
      revision: 5,
      meetingKey: 'harborline-sync',
      elapsedMs: 61_000,
      mic: 'off',
      system: 'off',
      failure: null,
      notice: null,
      hasHeardCall: true,
      engine: 'ready',
      segmentCount: 0,
      isCaptureAvailable: true,
      isMicPaused: false,
      pauseCause: null,
      leaveEndAt: null,
      leftAt: null,
      rejoinUntil: null,
      keepGoingUntil: null,
    };
    renderBar();
    screen.getByRole('button', { name: 'Transcribing 01:01' });
    cleanup();
    hooks.recorder = null;
    renderBar();
    expect(screen.queryByRole('button', { name: /Transcribing/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Nothing is running' })).toBeDefined();
  });

  it('closes the right zone with New session, leaving report and setup to the rail foot', () => {
    const { container } = renderBar();
    const right = zones(container)[2];

    expect(right?.lastElementChild).toBe(screen.getByRole('button', { name: 'New session' }));
    expect(screen.queryByRole('button', { name: /report an issue/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /onboarding checklist/i })).toBeNull();
  });

  it('asks for a new session once, from the one New session button', () => {
    const spy = vi.fn();
    window.addEventListener('goodboy:new-session', spy);
    renderBar();

    fireEvent.click(screen.getByRole('button', { name: 'New session' }));

    expect(screen.getAllByRole('button', { name: 'New session' })).toHaveLength(1);
    expect(spy).toHaveBeenCalledOnce();
    window.removeEventListener('goodboy:new-session', spy);
  });

  it('leaves session breadcrumbs to the page, not the drag strip', () => {
    renderBar();
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
  });
});
