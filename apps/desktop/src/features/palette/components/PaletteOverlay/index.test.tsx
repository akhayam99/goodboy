// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(async () => new Promise<never>(() => undefined)),
}));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));
vi.mock('../../hooks/useSessionsEverywhere', () => ({
  useSessionsEverywhere: () => elsewhere.refs,
}));

import { selectDetailDrawer } from '../../../../store/slices/drawer/selectDetailDrawer';
import { selectIsAskOpen } from '../../../../store/slices/ask/selectIsAskOpen';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type {
  AgentId,
  ChatId,
  IsoDateTime,
  MountId,
  ProjectScript,
  ProjectScriptId,
  SessionId,
  SessionMountView,
  SessionProjectMount,
  WorkspaceId,
} from '@goodboy/types';
import type { SessionTitleRef } from '@goodboy/db';
import { TEST_NOW, anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { seedBoardScene } from '../../../../app/components/MockScene/scenes/BoardScene';
import { ToastProvider } from '../../../../shared/components/Toast';
import { STORAGE_KEYS } from '../../../../shared/lib/storage-keys';
import { agentPlace, sessionPlace } from '../../../../store/slices/navigation/place';
import { holdPaletteScope } from '../../heldPaletteScope';
import type { HeldScope } from '../../types';

type CommitScope = Extract<HeldScope, { kind: 'commit' }>;
import { tooltipTextOf } from '../../../../__tests__/helpers/tooltip';
import { selectIsContextTabOpen } from '../../../../store/slices/contextDrawer/selectIsContextTabOpen';
import { PaletteOverlay } from './index';
import type { AppStore } from '../../../../store/store';

const elsewhere = vi.hoisted(() => ({ refs: [] as ReadonlyArray<SessionTitleRef> }));

const PAYOUT = 'mock-board-session-payout-export' as SessionId;
const IMPLEMENTER = 'mock-board-agent-export-implementer' as AgentId;
const ARCHIVED = 'mock-board-session-refund-macros' as SessionId;

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  elsewhere.refs = [];
  seedBoardScene();
});

afterEach(() => {
  cleanup();
});

const openIn = (sessionId: SessionId | null, agentId: AgentId | null = null) => {
  if (sessionId !== null) {
    act(() =>
      useAppStore.getState().navigate({
        to: agentId === null ? sessionPlace({ sessionId }) : agentPlace({ sessionId, agentId }),
      }),
    );
  }
  const onClose = vi.fn();
  render(
    <ToastProvider>
      <PaletteOverlay onClose={onClose} />
    </ToastProvider>,
  );
  return { onClose, input: screen.getByRole('combobox', { name: 'Search or run' }) };
};

const type = (input: HTMLElement, value: string) => {
  fireEvent.change(input, { target: { value } });
};

const optionNames = () =>
  screen.queryAllByRole('option').map((option) => option.getAttribute('aria-label'));

const selectedName = () =>
  screen
    .getAllByRole('option')
    .find((option) => option.getAttribute('aria-selected') === 'true')
    ?.getAttribute('aria-label');

const scopeChipOf = ({ label }: { readonly label: string }): HTMLElement => {
  const chip = screen.getAllByText(label)[0]?.parentElement ?? null;
  if (chip === null) {
    throw new Error('the scope chip has no root');
  }
  return chip;
};

describe('PaletteOverlay, the commands mode', () => {
  it('names the session in a scope chip and lists its verbs first', () => {
    openIn(PAYOUT);

    const chip = scopeChipOf({ label: 'Speed up the payout export for large merchants' });
    expect(tooltipTextOf({ element: chip })).toBe('Backspace removes the scope');
    screen.getByText('For this session');
    expect(optionNames()[0]).toBe('Open changes');
    expect(optionNames()[0]).not.toMatch(/^Message /);
    expect(optionNames()[1]).toBe('Message Implementer');
    expect(selectedName()).toBe('Open changes');
    expect(optionNames()).toContain('All actions for this session');
    expect(optionNames()).not.toContain('Delete…');
  });

  it('puts the sessions that need you first on the Board, longest waiting first like the column', () => {
    openIn(null);

    const needsYou = screen.getByText('Needs you');
    const first = screen.getAllByRole('option')[0];
    expect(
      needsYou.compareDocumentPosition(first as Node) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(optionNames().slice(0, 2)).toEqual([
      'Warn merchants before a payout hold',
      'Fix the rounding drift in the settlement export',
    ]);
    expect(screen.queryByText('Next')).toBeNull();
    expect(screen.queryByText('For this session')).toBeNull();
  });

  it('opens a session that needs you where the Now chip opens it', () => {
    const { onClose } = openIn(null);

    fireEvent.mouseDown(screen.getAllByRole('option')[0] as HTMLElement);

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(useAppStore.getState().currentSessionId).not.toBeNull();
  });

  it('drops the scope on Backspace in an empty input', () => {
    const { input } = openIn(PAYOUT);

    fireEvent.keyDown(input, { key: 'Backspace' });

    expect(screen.queryByText('Speed up the payout export for large merchants')).toBeNull();
    expect(screen.queryByText('For this session')).toBeNull();
  });

  it('ranks the payout export first for pay export, across groups', () => {
    const { input } = openIn(null);

    type(input, 'pay export');

    expect(selectedName()).toBe('Speed up the payout export for large merchants');
    expect(screen.queryByText('Sessions')).toBeNull();
  });

  it('lists sessions of other workspaces and names their workspace', () => {
    elsewhere.refs = [
      {
        sessionId: 'northwind-session-ledger' as SessionId,
        workspaceId: 'northwind' as WorkspaceId,
        goal: 'Backfill the ledger snapshot for Northwind',
        stateKind: 'idle',
        updatedAt: '2026-09-27T10:00:00.000Z' as IsoDateTime,
      },
    ];
    useAppStore.setState((state) => ({
      workspaces: [
        ...state.workspaces,
        { ...state.workspaces[0]!, id: 'northwind' as WorkspaceId, name: 'Northwind' },
      ],
    }));
    const { input } = openIn(null);

    type(input, 'backfill snapshot');

    const option = screen.getByRole('option', {
      name: 'Backfill the ledger snapshot for Northwind',
    });
    expect(option.getAttribute('aria-description')).toMatch(/^Northwind · /);
  });

  it('shows what was used recently when the input is empty', () => {
    localStorage.setItem(
      STORAGE_KEYS.paletteFrecency,
      JSON.stringify({ [`session:${PAYOUT}`]: [Date.now() - 1000] }),
    );
    openIn(null);

    screen.getByText('Recent');
    const names = optionNames();
    const recentAt = names.indexOf('Speed up the payout export for large merchants');
    expect(recentAt).toBeGreaterThanOrEqual(0);
    expect(recentAt).toBeLessThan(names.indexOf('Tasks'));
  });

  it('opens every verb of a row on the right arrow and goes back on the left', () => {
    const { input } = openIn(null);
    type(input, 'pay export');

    fireEvent.keyDown(input, { key: 'ArrowRight' });

    screen.getByPlaceholderText('Filter actions…');
    screen.getByText('Copy and export');
    screen.getByText('Danger');
    expect(optionNames()).toContain('Archive…');

    fireEvent.keyDown(input, { key: 'ArrowLeft' });
    screen.getByPlaceholderText('Search or run');
  });

  it('previews the highlighted session with its facts', () => {
    const { input } = openIn(null);
    type(input, 'pay export');

    const preview = screen.getByRole('complementary', { name: 'Preview' });
    within(preview).getByText('Stage');
    expect(within(preview).queryByText('Spend')).toBeNull();
  });

  it('morphs Delete into an inline confirm and deletes only after the confirm', () => {
    const deleteTask = vi.fn(async () => undefined);
    useAppStore.setState({
      deleteTask,
      sessionPhaseRuns: { [PAYOUT]: [] },
      sessionArtifacts: { [PAYOUT]: [] },
      sessionPlans: { [PAYOUT]: [] },
      sessionProjectMounts: { [PAYOUT]: [] },
      sessionBranches: {},
    } as never);
    const { input, onClose } = openIn(PAYOUT);
    type(input, 'delete');

    fireEvent.keyDown(input, { key: 'Enter' });
    screen.getByText('Delete session?');
    expect(deleteTask).not.toHaveBeenCalled();

    fireEvent.keyDown(input, { key: 'Escape' });
    expect(screen.queryByText('Delete session?')).toBeNull();
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.keyDown(input, { key: 'Enter' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(deleteTask).toHaveBeenCalledWith(PAYOUT);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('archives an idle session at once', async () => {
    const bulkArchiveTask = vi.fn<AppStore['bulkArchiveTask']>(async () => ({
      succeeded: [],
      failed: [],
    }));
    useAppStore.setState({ bulkArchiveTask, sessionPhaseRuns: { [PAYOUT]: [] } });
    const { input } = openIn(PAYOUT);
    type(input, 'archive');

    await act(async () => {
      fireEvent.keyDown(input, { key: 'Enter' });
    });

    expect(bulkArchiveTask).toHaveBeenCalledWith([PAYOUT]);
  });

  it('with a live agent asks before Archive and archives only after the confirm', async () => {
    const bulkArchiveTask = vi.fn<AppStore['bulkArchiveTask']>(async () => ({
      succeeded: [],
      failed: [],
    }));
    useAppStore.setState({
      bulkArchiveTask,
      sessionPhaseRuns: { [PAYOUT]: [anAgent({ sessionId: PAYOUT, status: 'running' })] },
    });
    const { input } = openIn(PAYOUT);
    type(input, 'archive');

    fireEvent.keyDown(input, { key: 'Enter' });
    screen.getByText('Stop 1 agent and archive?');
    expect(bulkArchiveTask).not.toHaveBeenCalled();

    fireEvent.keyDown(input, { key: 'Escape' });
    expect(screen.queryByText('Stop 1 agent and archive?')).toBeNull();
    expect(bulkArchiveTask).not.toHaveBeenCalled();

    fireEvent.keyDown(input, { key: 'Enter' });
    await act(async () => {
      fireEvent.keyDown(input, { key: 'Enter' });
    });
    expect(bulkArchiveTask).toHaveBeenCalledWith([PAYOUT]);
  });

  it('refreshes the open session', () => {
    const resyncSession = vi.fn(async () => undefined);
    useAppStore.setState({ resyncSession } as never);
    const { input } = openIn(PAYOUT);
    type(input, 'refresh session');

    fireEvent.mouseDown(screen.getByRole('option', { name: 'Refresh session' }));

    expect(resyncSession).toHaveBeenCalledWith({ sessionId: PAYOUT });
  });

  it('offers no refresh outside a session or on an archived one', () => {
    const outside = openIn(null);
    type(outside.input, 'refresh session');
    expect(screen.queryByRole('option', { name: 'Refresh session' })).toBeNull();
    cleanup();

    const archived = openIn(ARCHIVED);
    type(archived.input, 'refresh session');
    expect(screen.queryByRole('option', { name: 'Refresh session' })).toBeNull();
  });

  it('closes on Escape and on a click outside', () => {
    const { input, onClose } = openIn(null);

    fireEvent.keyDown(input, { key: 'Escape' });
    fireEvent.mouseDown(screen.getByTestId('palette-scrim'));

    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe('PaletteOverlay, one look for both modes', () => {
  const dialogWidthClassOf = (): ReadonlyArray<string> =>
    screen
      .getByRole('dialog')
      .className.split(' ')
      .filter((name) => name.startsWith('max-w-'));

  it('keeps one width for Commands and for Search', () => {
    const { unmount } = render(
      <ToastProvider>
        <PaletteOverlay onClose={vi.fn()} />
      </ToastProvider>,
    );
    const commands = dialogWidthClassOf();
    unmount();
    render(
      <ToastProvider>
        <PaletteOverlay mode="search" onClose={vi.fn()} />
      </ToastProvider>,
    );

    expect(commands).toEqual(['max-w-(--measure)']);
    expect(dialogWidthClassOf()).toEqual(commands);
  });

  it('shows the same footer of keys in both modes, with Close in each', () => {
    const { input } = openIn(null);

    within(screen.getByRole('list', { name: 'Keys' })).getByText('Close');
    fireEvent.keyDown(input, { key: 'Tab' });

    within(screen.getByRole('list', { name: 'Keys' })).getByText('Close');
    expect(screen.getAllByRole('list', { name: 'Keys' })).toHaveLength(1);
  });

  it('says what did not match, then offers Ask instead and the Tab to Search', () => {
    const { input } = openIn(null);

    type(input, 'zzqxjk');

    screen.getByText('Nothing matches “zzqxjk”.');
    screen.getByText('Ask instead');
    expect(optionNames()).toEqual(['Ask in chat']);
    screen.getByText('Press Tab to search messages, plans and issues.');
  });

  it('says what did not match for a prefixed search that finds nothing', () => {
    const { input } = openIn(null);

    type(input, '@zzqxjk');

    screen.getByText('Nothing matches “@zzqxjk”.');
    expect(screen.queryByText('Ask instead')).toBeNull();
    expect(screen.queryByText('Press Tab to search messages, plans and issues.')).toBeNull();
  });

  it('draws the phrase for no match only when something matched nothing', () => {
    const { input } = openIn(null);

    type(input, 'pay');

    expect(screen.queryByText(/^Nothing matches/)).toBeNull();
  });
});

describe('PaletteOverlay offers only the verbs the object state allows', () => {
  it('offers Restore and Delete on an archived session, never Archive or Review', () => {
    const { input } = openIn(ARCHIVED);

    expect(optionNames()).toContain('Restore');
    expect(optionNames()).not.toContain('Archive');
    type(input, 'archive');
    expect(optionNames()).not.toContain('Archive');
    type(input, 'review');
    expect(optionNames()).not.toContain('Open comments');
  });

  it('finds the Comments tab under its former name, Review', () => {
    const { input } = openIn(PAYOUT);

    type(input, 'review');

    expect(optionNames().filter((name) => name?.endsWith('omments') === true)).not.toEqual([]);
  });

  it('hides a blocked verb until it is searched, then shows it with its reason', () => {
    const { input } = openIn(PAYOUT);

    expect(optionNames()).not.toContain('Open in editor');

    type(input, 'editor');
    const blocked = screen.getByRole('option', { name: 'Open in editor' });
    expect(blocked.getAttribute('aria-disabled')).toBe('true');
    expect(blocked.getAttribute('aria-description')).toBe('This session has no worktree yet');
  });

  it('does not run a blocked verb on Enter', () => {
    const { input, onClose } = openIn(PAYOUT);
    type(input, 'open in editor');

    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onClose).not.toHaveBeenCalled();
  });

  it('offers Stop on a running agent and never on an idle one', () => {
    act(() => {
      useAppStore.setState(
        (state) =>
          ({
            agentTurnState: {
              ...state.agentTurnState,
              [IMPLEMENTER]: {
                kind: 'running',
                runId: 'run',
                startedAt: '2026-09-28T09:00:00.000Z',
              },
            },
          }) as never,
      );
    });
    const running = openIn(PAYOUT, IMPLEMENTER);
    screen.getByText('For this agent');
    expect(optionNames()).toContain('Stop');
    cleanup();

    act(() => {
      useAppStore.setState(
        (state) =>
          ({
            agentTurnState: { ...state.agentTurnState, [IMPLEMENTER]: undefined },
          }) as never,
      );
    });
    const idle = openIn(PAYOUT, IMPLEMENTER);
    type(idle.input, 'interrupt');
    expect(screen.queryByRole('option', { name: 'Stop' })).toBeNull();
    expect(running.onClose).not.toHaveBeenCalled();
  });

  it('opens the choices of a verb with a submenu, like Change model', () => {
    const setAgentConfig = vi.fn(async () => undefined);
    useAppStore.setState({ setAgentConfig } as never);
    const { input } = openIn(PAYOUT, IMPLEMENTER);
    type(input, 'change model');

    fireEvent.keyDown(input, { key: 'Enter' });

    screen.getByPlaceholderText('Filter actions…');
    expect(optionNames().length).toBeGreaterThan(0);
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(setAgentConfig).toHaveBeenCalledOnce();
  });

  it('keeps the session verbs under the agent verbs when an agent is selected', () => {
    openIn(PAYOUT, IMPLEMENTER);

    const eyebrows = screen
      .getAllByText(/^For this (agent|session)$/)
      .map((node) => node.textContent);
    expect(eyebrows).toEqual(['For this agent', 'For this session']);
    expect(optionNames()).toContain('Start…');
  });
});

describe('PaletteOverlay, copy worktree path', () => {
  const writeText = vi.fn(async (_text: string) => undefined);

  const mount = (name: string, branch: string) => ({
    mountId: `mount-${name}`,
    sessionId: PAYOUT,
    mountName: name,
    worktreePath: `/worktrees/${name}`,
    branch,
  });

  const seedMounts = (mounts: ReadonlyArray<ReturnType<typeof mount>>) => {
    act(() => {
      useAppStore.setState(
        (state) =>
          ({
            sessionProjectMounts: { ...state.sessionProjectMounts, [PAYOUT]: mounts },
          }) as never,
      );
    });
  };

  beforeEach(() => {
    writeText.mockClear();
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  });

  it('copies the only worktree straight away, from the agent scope too', () => {
    seedMounts([mount('ledger-core', 'hl/payout-export')]);
    const { input, onClose } = openIn(PAYOUT, IMPLEMENTER);
    type(input, 'copy worktree');

    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onClose).toHaveBeenCalledOnce();
    expect(writeText).toHaveBeenCalledWith('/worktrees/ledger-core');
  });

  it('picks one of several worktrees inside the palette, or copies all of them', () => {
    seedMounts([
      mount('ledger-core', 'hl/payout-export'),
      mount('notify-relay', 'hl/payout-webhook'),
    ]);
    const first = openIn(PAYOUT);
    type(first.input, 'copy worktree');
    fireEvent.keyDown(first.input, { key: 'Enter' });

    expect(optionNames()).toEqual(['ledger-core', 'notify-relay', 'Copy all paths']);
    type(first.input, 'webhook');
    fireEvent.keyDown(first.input, { key: 'Enter' });
    expect(writeText).toHaveBeenLastCalledWith('/worktrees/notify-relay');
    cleanup();

    const second = openIn(PAYOUT);
    type(second.input, 'copy worktree');
    fireEvent.keyDown(second.input, { key: 'Enter' });
    fireEvent.keyDown(second.input, { key: 'Enter', metaKey: true });
    expect(writeText).toHaveBeenLastCalledWith('/worktrees/ledger-core\n/worktrees/notify-relay');
    expect(second.onClose).toHaveBeenCalledOnce();
  });
});

describe('PaletteOverlay, run a script', () => {
  const SCRIPT_NAME = 'Replay settlement batch';

  const isMountId = (value: string): value is MountId => value.startsWith('mount-');
  const isScriptId = (value: string): value is ProjectScriptId => value.startsWith('script-');

  const mountIdOf = ({ branch }: { readonly branch: string }): MountId => {
    const value = `mount-${branch.replace('/', '-')}`;
    if (!isMountId(value)) {
      throw new Error(`Not a mount id: ${value}`);
    }
    return value;
  };

  const REPLAY_ID = 'script-replay';

  const replayIdOf = (): ProjectScriptId => {
    if (!isScriptId(REPLAY_ID)) {
      throw new Error(`Not a script id: ${REPLAY_ID}`);
    }
    return REPLAY_ID;
  };

  const seedScriptMounts = (branches: ReadonlyArray<string>) => {
    act(() => {
      useAppStore.setState((state) => {
        const workspaceId = state.currentWorkspaceId;
        const project = state.projects.find((candidate) => candidate.workspaceId === workspaceId);
        if (workspaceId === null || project === undefined) {
          throw new Error('the board scene has no project');
        }
        const mounts = branches.map((branch): SessionProjectMount => ({
          mountId: mountIdOf({ branch }),
          sessionId: PAYOUT,
          projectId: project.id,
          mountName: project.name,
          worktreePath: `/worktrees/${branch.replace('/', '-')}`,
          lastWorktreePath: null,
          repoRoot: project.rootPath,
          branch,
          baseBranch: 'main',
          parallelIndex: 0,
          isAttached: true,
          diskState: 'present',
          revision: 1,
        }));
        const views = mounts.map((mount): SessionMountView => ({
          ...mount,
          id: mount.mountId,
          repoSlug: null,
          createdAt: TEST_NOW,
          updatedAt: TEST_NOW,
        }));
        const script: ProjectScript = {
          id: replayIdOf(),
          projectId: project.id,
          name: SCRIPT_NAME,
          body: 'pnpm replay',
          sortOrder: 0,
          createdAt: TEST_NOW,
          updatedAt: TEST_NOW,
        };
        return {
          sessionProjectMounts: { ...state.sessionProjectMounts, [PAYOUT]: mounts },
          sessionMounts: { ...state.sessionMounts, [PAYOUT]: views },
          projectScripts: { ...state.projectScripts, [workspaceId]: [script] },
        };
      });
    });
  };

  it('asks which branch on the session level when the project has two', () => {
    seedScriptMounts(['hl/payout-export', 'hl/payout-webhook']);
    const { input, onClose } = openIn(PAYOUT);
    type(input, SCRIPT_NAME);

    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onClose).not.toHaveBeenCalled();
    screen.getByText(`Run ${SCRIPT_NAME} on which branch?`);
    expect(optionNames()).toEqual(['hl/payout-export', 'hl/payout-webhook']);
    expect(input.getAttribute('placeholder')).toBe('Filter branches…');
    expect(selectedName()).toBe('hl/payout-export');

    type(input, 'webhook');
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onClose).toHaveBeenCalledOnce();
    expect(useAppStore.getState().scriptRuns[PAYOUT]?.['script-replay']?.mountId).toBe(
      'mount-hl-payout-webhook',
    );
  });

  it('puts the branch that ran a script last first', () => {
    seedScriptMounts(['hl/payout-export', 'hl/payout-webhook']);
    act(() => {
      useAppStore.setState({
        scriptRuns: {
          [PAYOUT]: {
            'script-other': {
              status: 'ok',
              result: null,
              runId: 'run-before',
              startedAt: 1,
              mountId: mountIdOf({ branch: 'hl/payout-webhook' }),
            },
          },
        },
      });
    });
    const { input } = openIn(PAYOUT);
    type(input, SCRIPT_NAME);

    fireEvent.keyDown(input, { key: 'Enter' });

    expect(optionNames()).toEqual(['hl/payout-webhook', 'hl/payout-export']);
  });

  it('runs at once on the only branch of the project', () => {
    seedScriptMounts(['hl/payout-export']);
    const { input, onClose } = openIn(PAYOUT);
    type(input, SCRIPT_NAME);

    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onClose).toHaveBeenCalledOnce();
    expect(useAppStore.getState().scriptRuns[PAYOUT]?.['script-replay']?.mountId).toBe(
      'mount-hl-payout-export',
    );
  });

  it('runs on the branch page the user is on without asking', () => {
    seedScriptMounts(['hl/payout-export', 'hl/payout-webhook']);
    act(() => useAppStore.getState().navigate({ to: sessionPlace({ sessionId: PAYOUT }) }));
    act(() => {
      useAppStore.setState((state) => ({
        activeLens: { ...state.activeLens, [PAYOUT]: 'branch' },
        diffMountPath: { ...state.diffMountPath, [PAYOUT]: '/worktrees/hl-payout-webhook' },
      }));
    });
    const onClose = vi.fn();
    render(
      <ToastProvider>
        <PaletteOverlay onClose={onClose} />
      </ToastProvider>,
    );
    const input = screen.getByRole('combobox', { name: 'Search or run' });
    type(input, SCRIPT_NAME);

    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onClose).toHaveBeenCalledOnce();
    expect(useAppStore.getState().scriptRuns[PAYOUT]?.['script-replay']?.mountId).toBe(
      'mount-hl-payout-webhook',
    );
  });
});

const IMPORTER_SHA = 'b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1';

const commitScope = (fields: {
  readonly isFolded?: boolean;
  readonly canFoldDown?: boolean;
  readonly onRename?: () => void;
}): CommitScope => ({
  kind: 'commit',
  sessionId: PAYOUT,
  facts: {
    sha: IMPORTER_SHA,
    shortSha: 'b2c3d4e',
    subject: 'Keep trailing-comma rows in the ledger-core importer',
    isFolded: fields.isFolded ?? false,
    isRemoved: false,
    canRemove: true,
    canFoldDown: fields.canFoldDown ?? true,
    onRename: fields.onRename ?? vi.fn(),
    onFoldDown: vi.fn(),
    onSquashDown: vi.fn(),
    onToggleRemove: vi.fn(),
    onSeparate: vi.fn(),
    onMove: vi.fn(),
  },
});

const focusCommitRow = (scope: CommitScope): (() => void) => {
  const row = document.createElement('div');
  row.tabIndex = 0;
  document.body.append(row);
  const release = holdPaletteScope({ element: row, scope });
  row.focus();
  return () => {
    release();
    row.remove();
  };
};

describe('PaletteOverlay on a focused commit row', () => {
  it('opens on the commit with its verbs first, in the order of its ⋯ menu', () => {
    const release = focusCommitRow(commitScope({}));
    openIn(PAYOUT);

    const chip = scopeChipOf({ label: 'Keep trailing-comma rows in the ledger-core importer' });
    expect(tooltipTextOf({ element: chip })).toBe('Backspace removes the scope');
    screen.getByText('For this commit');
    expect(optionNames().slice(0, 7)).toEqual([
      'Reword',
      'Combine, drop message',
      'Combine, keep message',
      'Move up',
      'Move down',
      'Copy SHA',
      'Copy subject',
    ]);
    release();
  });

  it('runs the verb on that commit', () => {
    const onRename = vi.fn();
    const release = focusCommitRow(commitScope({ onRename }));
    const { input } = openIn(PAYOUT);

    type(input, 'reword');
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onRename).toHaveBeenCalledTimes(1);
    release();
  });

  it('offers only Separate and the copies on a folded commit', () => {
    const release = focusCommitRow(commitScope({ isFolded: true }));
    openIn(PAYOUT);

    expect(optionNames().slice(0, 3)).toEqual(['Separate commit', 'Copy SHA', 'Copy subject']);
    expect(optionNames()).not.toContain('Reword');
    release();
  });

  it('hides Combine, keep message on the oldest commit until it is searched, then gives the reason', () => {
    const release = focusCommitRow(commitScope({ canFoldDown: false }));
    const { input } = openIn(PAYOUT);

    expect(optionNames()).not.toContain('Combine, keep message');
    type(input, 'keep');
    const blocked = screen.getByRole('option', { name: 'Combine, keep message' });
    expect(blocked.getAttribute('aria-disabled')).toBe('true');
    expect(blocked.getAttribute('aria-description')).toBe('No commit below');
    release();
  });

  it('falls back to the session once focus leaves the commit row', () => {
    const release = focusCommitRow(commitScope({}));
    (document.activeElement as HTMLElement).blur();
    openIn(PAYOUT);

    screen.getByText('For this session');
    release();
  });
});

describe('PaletteOverlay, Ask in chat', () => {
  it('puts Ask in chat first on every search, with the query, above Jump to', () => {
    const { input } = openIn(null);

    type(input, 'pay export');

    expect(optionNames()[0]).toBe('Ask in chat');
    expect(
      screen.getByRole('option', { name: 'Ask in chat' }).getAttribute('aria-description'),
    ).toBe('"pay export"');
    screen.getByText('Go to');
  });

  it('keeps the best match picked for a name, and Ask in chat picked for a question', () => {
    const { input } = openIn(null);

    type(input, 'pay export');
    expect(selectedName()).toBe('Speed up the payout export for large merchants');

    type(input, 'Where do we validate IBANs?');
    expect(selectedName()).toBe('Ask in chat');
  });

  it('opens a new chat with the query as its first message on Enter', async () => {
    const createChat = vi.fn(async () => 'chat-ask' as ChatId);
    const sendChatMessage = vi.fn(async () => true);
    const loadSetting = vi.fn(async () => null);
    useAppStore.setState({ createChat, sendChatMessage, loadSetting });
    const { input, onClose } = openIn(null);

    type(input, 'Where do we validate IBANs?');
    await act(async () => {
      fireEvent.keyDown(input, { key: 'Enter' });
    });

    expect(onClose).toHaveBeenCalled();
    expect(createChat).toHaveBeenCalledWith(
      expect.objectContaining({ workspaceId: useAppStore.getState().currentWorkspaceId }),
    );
    expect(useAppStore.getState().appStudio).toEqual({ kind: 'chat', chatId: 'chat-ask' });
    expect(sendChatMessage).toHaveBeenCalledWith({
      chatId: 'chat-ask',
      content: 'Where do we validate IBANs?',
    });
  });

  it('offers Ask about this session first inside a session, then Ask in chat', () => {
    const { input } = openIn(PAYOUT);

    type(input, 'pay export');

    expect(optionNames().slice(0, 2)).toEqual(['Ask about this session', 'Ask in chat']);
    expect(selectedName()).toBe('Speed up the payout export for large merchants');
    type(input, 'Why did the tester fail?');
    expect(selectedName()).toBe('Ask about this session');
  });

  it('opens Ask beside the session and sends the question on Enter', async () => {
    const sendAskQuestion = vi.fn(async () => true);
    useAppStore.setState({ sendAskQuestion });
    const { input, onClose } = openIn(PAYOUT);

    type(input, 'Why did the tester fail?');
    await act(async () => {
      fireEvent.keyDown(input, { key: 'Enter' });
    });

    expect(onClose).toHaveBeenCalled();
    expect(selectIsAskOpen({ state: useAppStore.getState(), sessionId: PAYOUT })).toBe(true);
    expect(selectDetailDrawer({ state: useAppStore.getState() })).toBeNull();
    expect(selectIsContextTabOpen({ state: useAppStore.getState(), sessionId: PAYOUT })).toBe(
      false,
    );
    expect(sendAskQuestion).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: PAYOUT, question: 'Why did the tester fail?' }),
    );
  });

  it('offers Open in your browser for a typed address when no workspace is open', () => {
    useAppStore.setState({ currentWorkspaceId: null });
    const { input } = openIn(null);

    type(input, 'localhost:5173');

    expect(optionNames()).toEqual(['Open localhost:5173']);
    expect(
      screen.getByRole('option', { name: 'Open localhost:5173' }).getAttribute('aria-description'),
    ).toBe('In your browser');
  });

  it('offers Open beside this session for a typed address inside a session', () => {
    const { input } = openIn(PAYOUT);

    type(input, 'localhost:5173');

    expect(optionNames()[0]).toBe('Open localhost:5173');
    expect(
      screen.getByRole('option', { name: 'Open localhost:5173' }).getAttribute('aria-description'),
    ).toBe('Beside this session');
  });

  it('keeps Ask in chat alone on the Board', () => {
    const { input } = openIn(null);
    type(input, 'Why did the tester fail?');
    expect(optionNames()).not.toContain('Ask about this session');
  });

  it('stacks a filter popover opened inside the palette in the palette layer', () => {
    render(
      <ToastProvider>
        <PaletteOverlay mode="search" onClose={vi.fn()} />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByRole('combobox', { name: 'Filter by type' }));

    const portal = document.querySelector('[data-dropdown-portal]');
    expect(portal).not.toBeNull();
    expect(portal?.parentElement?.className).toContain('z-command-palette');
  });

  it('offers no Ask in chat on an empty input or a prefixed search', () => {
    const { input } = openIn(null);

    expect(optionNames()).not.toContain('Ask in chat');
    type(input, '>refresh');
    expect(optionNames()).not.toContain('Ask in chat');
  });
});

describe('PaletteOverlay on a focused issue', () => {
  const issueOf = () => {
    const issue = Object.values(useAppStore.getState().sessionExternalTasks)
      .flat()
      .find((task) => task.identifier === 'HBL-412');
    if (issue === undefined) {
      throw new Error('Expected the HBL-412 issue in the board scene');
    }
    return issue;
  };

  const focusIssue = () => {
    const { sessionId, provider, externalId } = issueOf();
    act(() => {
      useAppStore.setState((state) => ({
        focusedExternalTask: {
          ...state.focusedExternalTask,
          [sessionId]: { provider, externalId, projectId: null },
        },
      }));
    });
  };

  it('lists Move to with the open branches and moves the issue to the one picked', async () => {
    const moveSessionExternalTask = vi.fn(async () => undefined);
    useAppStore.setState({ moveSessionExternalTask });
    const { input } = openIn(issueOf().sessionId);
    focusIssue();
    type(input, 'move to');

    expect(optionNames()).toContain('Move to');
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(optionNames()).toEqual([
      'payments-api · hl/fix-duplicate-credit',
      'notify-relay · hl/surface-retry-state',
    ]);
    fireEvent.keyDown(input, { key: 'Enter' });
    await vi.waitFor(() => expect(moveSessionExternalTask).toHaveBeenCalledOnce());
    expect(moveSessionExternalTask).toHaveBeenCalledWith(
      expect.objectContaining({
        sessionId: issueOf().sessionId,
        to: expect.objectContaining({ kind: 'branch', branch: 'hl/fix-duplicate-credit' }),
      }),
    );
  });

  it('offers no Move to until an issue is focused', () => {
    const { input } = openIn(issueOf().sessionId);
    type(input, 'move to');

    expect(screen.queryByRole('option', { name: 'Move to' })).toBeNull();
  });
});
