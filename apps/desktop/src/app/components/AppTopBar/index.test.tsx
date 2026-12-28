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
      repoDivergence: {},
      repoPull: {},
      repoCheckInFlight: {},
      repoCheckedAt: {},
      navigation: {},
      currentSessionId: null,
      appStudio: null,
      notesPanel: { isOpen: false, entryId: null },
      captureEntries: [],
      sessionDrafts: {},
      settings: {} as Record<string, string>,
      saveSetting: vi.fn(async () => undefined),
      chatStreams: {},
      unreadChatIds: [],
      back: vi.fn(),
      forward: vi.fn(),
      goToHistory: vi.fn(),
      navigate: vi.fn(),
      closeStudio: vi.fn(),
      voiceMic: 'ready',
      voiceHeard: null,
      voicePlan: null,
      voiceDictation: null,
      voiceTurns: {},
      voiceTurnIds: [],
      voiceSpoken: [],
      voiceListening: null,
      voiceListenNote: null,
      voiceNoticeDismissedKey: null,
      voiceCardDismissedKey: null,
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

vi.mock('../../../features/workspace/components/FolderGitWatch', () => ({
  FolderGitWatch: () => null,
}));

beforeEach(() => {
  hooks.sessions = [];
  hooks.groups = [];
  hooks.attention = noAttention();
  hooks.recorder = null;
  store.setCurrentSession.mockClear();
  store.settings = {};
});

afterEach(cleanup);

import { AppTopBar } from './index';
import { OPEN_COMMAND_PALETTE_EVENT } from '../../../features/onboarding/openCommandPaletteEvent';
import { shortcutGlyphs } from '../../../shared/keyboard/registry';
import { SETTING_SIDEBAR_HIDDEN } from '../../../features/settings/settings';

const ATTENTION_SESSION = {
  id: 'session-1' as SessionId,
  goal: 'Review the failing checks',
} as unknown as Session;

const renderBar = () => render(<AppTopBar onOpenScript={vi.fn()} />);

type ZoneName = 'start' | 'center' | 'end';

type ZoneParams = {
  readonly container: HTMLElement;
  readonly name: ZoneName;
};

const zoneOf = ({ container, name }: ZoneParams): HTMLElement => {
  const zone = container.querySelector<HTMLElement>(`[data-top-bar-zone="${name}"]`);
  if (zone === null) {
    throw new Error(`no ${name} zone`);
  }
  return zone;
};

const hideSidebar = (): void => {
  store.settings = { [SETTING_SIDEBAR_HIDDEN]: '1' };
};

describe('AppTopBar', () => {
  it('seats the sidebar toggle at the left, the search trio in the centre and the live state at the right, in one row that drags the window', () => {
    const { container } = renderBar();
    const bar = container.querySelector('[data-top-bar]');
    const start = zoneOf({ container, name: 'start' });
    const center = zoneOf({ container, name: 'center' });
    const end = zoneOf({ container, name: 'end' });

    expect(bar?.getAttribute('data-tauri-drag-region')).toBe('deep');
    expect(Array.from(bar?.children ?? []).slice(0, 3)).toEqual([start, center, end]);
    expect(start.contains(screen.getByRole('button', { name: 'Hide the sidebar' }))).toBe(true);
    expect(screen.queryByRole('button', { name: 'Sessions' })).toBeNull();
    expect(screen.queryByLabelText('Switch workspace: Harborline')).toBeNull();
    expect(center.contains(screen.getByRole('button', { name: /^Search/ }))).toBe(true);
    expect(end.contains(screen.getByTestId('notification-center'))).toBe(true);
  });

  it('centres history, search, the microphone and the pen in that order, with the bell last on the right', () => {
    const { container } = renderBar();
    const center = zoneOf({ container, name: 'center' });
    const nav = center.querySelector('[data-nav-cluster]') as HTMLElement;
    const search = screen.getByRole('button', { name: /^Search/ });
    const pen = screen.getByRole('button', { name: /^Notes/ });
    const end = zoneOf({ container, name: 'end' });
    const bell = screen.getByTestId('notification-center');
    const after = Node.DOCUMENT_POSITION_FOLLOWING;

    expect(nav.compareDocumentPosition(search) & after).toBeTruthy();
    const mic = screen.getByRole('button', { name: /^Start listening/ });
    expect(search.compareDocumentPosition(mic) & after).toBeTruthy();
    expect(mic.compareDocumentPosition(pen) & after).toBeTruthy();
    expect(center.children).toHaveLength(4);
    expect(end.lastElementChild?.lastElementChild).toBe(bell);
  });

  it('keeps the repositories chip, the tools and New session out of the bar while the sidebar shows', () => {
    const { container } = renderBar();

    expect(screen.queryByRole('button', { name: /^Repositories/ })).toBeNull();
    expect(container.querySelector('[data-header-tools]')).toBeNull();
    expect(container.querySelector('[data-footer-tools]')).toBeNull();
    expect(screen.queryByRole('button', { name: 'New session' })).toBeNull();
  });

  it('offers an icon-only New session after the sidebar toggle once the sidebar is hidden', () => {
    hideSidebar();
    const { container } = renderBar();
    const start = zoneOf({ container, name: 'start' });
    const create = screen.getByRole('button', { name: 'New session' });

    expect(create.textContent).toBe('');
    expect(start.contains(create)).toBe(true);
    expect(
      screen.getByRole('button', { name: 'Show the sidebar' }).compareDocumentPosition(create) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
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
    const center = zoneOf({ container, name: 'center' });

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

  it('seats Now before the bell on the right, with no spend beside them', () => {
    hooks.groups = [{ key: 'running', sessions: [ATTENTION_SESSION] }];
    const { container } = renderBar();
    const right = zoneOf({ container, name: 'end' });
    const now = screen.getByRole('button', { name: /running/ });
    const bell = screen.getByTestId('notification-center');

    expect(right.contains(now)).toBe(true);
    expect(right.lastElementChild?.lastElementChild).toBe(bell);
    expect(now.compareDocumentPosition(bell) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Spend/ })).toBeNull();
    expect(screen.queryByRole('toolbar', { name: 'Provider usage' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Impact' })).toBeNull();
  });

  it('reads Search or run beside the palette chord', () => {
    renderBar();

    const center = screen.getByRole('button', { name: /^Search or run \(/ });
    expect(center.textContent).toContain('Search or run');
  });

  it('puts the theme switch, the glass switch and the bell after the status chips', () => {
    const { container } = renderBar();
    const right = zoneOf({ container, name: 'end' });
    const theme = screen.getByRole('button', { name: /^Switch to (light|dark) theme$/ });
    const glass = screen.getByRole('button', { name: /^Turn glass (on|off)$/ });
    const bell = screen.getByTestId('notification-center');
    const controls = right.lastElementChild;

    expect(right.firstElementChild?.getAttribute('data-top-bar-group')).toBe('status');
    expect(controls?.getAttribute('data-top-bar-group')).toBe('controls');
    expect(controls?.children[0]?.contains(theme)).toBe(true);
    expect(controls?.children[1]?.contains(glass)).toBe(true);
    expect(controls?.lastElementChild).toBe(bell);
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

    const right = zoneOf({ container, name: 'end' });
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
    const right = zoneOf({ container, name: 'end' });
    const left = zoneOf({ container, name: 'start' });

    expect(right?.textContent).not.toContain('Needs you');
    expect(screen.queryByText('Idle')).toBeNull();
    expect(left?.querySelector('[data-sessions-needs-you]')).toBeNull();
    screen.getByTestId('notification-center');
  });

  it('drops the signal words below chrome-labels, keeping the count', () => {
    hooks.groups = [{ key: 'running', sessions: [ATTENTION_SESSION] }];
    renderBar();

    expect(screen.getByText('running').className).toContain('@min-chrome-labels/topbar:inline');
    expect(screen.getByText('1').className).not.toContain('hidden');
  });

  it.each([1024, 1280])(
    'shows a live call as a state of the Now chip at %i wide, with no new pill',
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
        pauseCause: null,
        leaveEndAt: null,
        leftAt: null,
        rejoinUntil: null,
        keepGoingUntil: null,
      };
      const { container } = renderBar();
      const now = screen.getByRole('button', { name: /^1 session running, Transcribing 12:04$/ });

      expect(zoneOf({ container, name: 'end' }).contains(now)).toBe(true);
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
    screen.getByRole('button', { name: 'Nothing is running' });
  });

  it('closes the right zone with the bell, leaving report and setup to the rail foot', () => {
    const { container } = renderBar();
    const right = zoneOf({ container, name: 'end' });

    expect(right.lastElementChild?.lastElementChild).toBe(
      screen.getByTestId('notification-center'),
    );
    expect(screen.queryByRole('button', { name: /report an issue/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /onboarding checklist/i })).toBeNull();
  });

  it('asks for a new session once from the compact button', () => {
    hideSidebar();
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
