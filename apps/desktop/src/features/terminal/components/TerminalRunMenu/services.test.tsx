// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../store/storyHarness')).dbModuleMock({
    listNudgeEvents: async () => [],
    listArtifactComments: async () => [],
  }),
);
vi.mock('../../../../shared/platform', () => ({ currentPlatform: () => 'darwin' }));
vi.mock('../../../../shared/lib/editor', () => ({ openUrl: vi.fn(async () => undefined) }));
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);
vi.mock('../../../../shared/components/GenericTerminalPanel/LazyGenericTerminalPanel', () => ({
  LazyGenericTerminalPanel: () => <div data-testid="terminal-panel" />,
}));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  brandId,
  type IsoDateTime,
  type ProjectScript,
  type ProjectScriptId,
} from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { sessionPlace } from '../../../../store/slices/navigation/place';
import { dispatchWindowEvent } from '../../../../shared/lib/dispatchWindowEvent';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  harborline,
  mountOf,
  paymentsApi,
  sessionOf,
} from '../../../workspace/testing/sessionColumn';
import { discoveredScriptId } from '../../../scripts/scripts';
import { scriptPinId } from '../../../scripts/scriptPinId';
import { scriptPinsKey } from '../../../scripts/scriptPinsKey';
import { openUrl } from '../../../../shared/lib/editor';
import { TerminalRunMenu } from '.';

const session = sessionOf({ goal: 'Retry the webhook' });
const payments = mountOf({ session, project: paymentsApi });

const packageGroup = ({ relDir }: { readonly relDir: string }) => ({
  source: 'package-json' as const,
  packageName: relDir === '' ? 'payments-api' : relDir,
  relDir,
  manager: 'pnpm',
  scripts: [
    { name: 'dev', command: 'vite' },
    { name: 'test', command: 'vitest run' },
  ],
});

const devKey = discoveredScriptId({
  worktreePath: payments.worktreePath,
  source: 'package-json',
  relDir: '',
  name: 'dev',
});

const devPin = scriptPinId({ source: 'package-json', relDir: '', name: 'dev', savedId: null });

const devRun = {
  scriptName: 'dev',
  projectName: paymentsApi.name,
  sessionId: session.id,
  startedAt: Date.now() - 5_000,
  phase: 'opened' as const,
  url: 'http://localhost:5173/',
  exitCode: null,
  tail: [],
};

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

type SeedParams = {
  readonly relDirs: ReadonlyArray<string>;
};

const seed = async ({ relDirs }: SeedParams): Promise<void> => {
  await resetStoryStore();
  stubStoryInvoke({
    terminal_open: null,
    terminal_write: null,
    terminal_close: null,
    terminal_list_live: [],
    monitor_snapshot: null,
    process_ledger_list: [],
    monitor_watched_ports: [],
    project_scripts_scan: relDirs.map((relDir) => packageGroup({ relDir })),
  });
  store.setState({
    workspaces: [harborline],
    currentWorkspaceId: harborline.id,
    projects: [paymentsApi],
    sessions: [session],
    sessionProjectMounts: { [session.id]: [payments] },
    projectScripts: { [harborline.id]: [] },
    terminalTabs: {},
    settings: { [scriptPinsKey({ projectId: paymentsApi.id })]: JSON.stringify([devPin]) },
    loadScriptPins: async () => undefined,
  });
  await act(async () => {
    store.getState().navigate({ to: sessionPlace({ sessionId: session.id }) });
  });
};

beforeEach(async () => {
  vi.mocked(openUrl).mockClear();
  await seed({ relDirs: [''] });
});

afterEach(() => {
  cleanup();
});

type MenuParams = {
  readonly sessionId: typeof session.id | null;
  readonly worktreePath: string;
};

const openRunMenu = async ({ sessionId, worktreePath }: MenuParams) => {
  render(
    <ToastProvider>
      <TerminalRunMenu
        sessionId={sessionId}
        workspaceId={harborline.id}
        worktreePath={worktreePath}
        projectName={paymentsApi.name}
      />
    </ToastProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Run a script' }));
  return screen.findByRole('dialog', { name: 'Run a script' });
};

const openSessionMenu = () =>
  openRunMenu({ sessionId: session.id, worktreePath: payments.worktreePath });

describe('the Run menu services', () => {
  it('links a running service to its port and opens it on a click', async () => {
    store.setState({ terminalRuns: { 'tab-1': devRun } });
    await openSessionMenu();

    fireEvent.click(screen.getByRole('button', { name: 'Open localhost:5173' }), { metaKey: true });

    await waitFor(() => expect(openUrl).toHaveBeenCalledWith('http://localhost:5173/'));
  });

  it('shows the port a script names while it is not running', async () => {
    store.setState({
      monitorScanned: {
        [paymentsApi.id]: [{ port: 4310, label: 'dev', source: 'script', relDir: '' }],
      },
    });
    await openSessionMenu();

    expect(screen.getAllByText(':4310')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Open localhost:4310' })).toBeNull();
  });

  it('offers the services that were running and starts them once', async () => {
    store.setState({
      endedWork: {
        at: 1,
        terminals: {},
        scripts: [
          { scriptId: devKey, sessionId: session.id, name: 'dev', cwd: payments.worktreePath },
        ],
      },
    });
    await openSessionMenu();

    fireEvent.click(screen.getByRole('button', { name: 'Start 1 service that was running' }));

    const runs = Object.values(store.getState().terminalRuns);
    expect(runs.map((run) => run.scriptName)).toEqual(['dev']);
    expect(store.getState().endedWork?.scripts).toEqual([]);
  });

  it('hides the row for a service that is running again', async () => {
    store.setState({
      terminalRuns: { 'tab-1': devRun },
      endedWork: {
        at: 1,
        terminals: {},
        scripts: [
          { scriptId: devKey, sessionId: session.id, name: 'dev', cwd: payments.worktreePath },
        ],
      },
    });
    await openSessionMenu();

    expect(screen.queryByRole('button', { name: /that was running/u })).toBeNull();
  });
});

describe('the Run menu packages', () => {
  it('keeps the first packages open and folds the rest until they are opened', async () => {
    await seed({ relDirs: ['', 'packages/a', 'packages/b', 'packages/c'] });
    await openSessionMenu();

    const folded = screen.getByRole('button', { name: /packages\/c/u });
    expect(folded.getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByRole('button', { name: /packages\/a/u }).getAttribute('aria-expanded')).toBe(
      'true',
    );
    expect(
      within(screen.getByRole('group', { name: /packages\/c/u })).queryAllByRole('option'),
    ).toEqual([]);

    fireEvent.click(folded);

    expect(
      within(screen.getByRole('group', { name: /packages\/c/u })).getAllByRole('option'),
    ).toHaveLength(2);
  });

  it('opens every package while a search is typed', async () => {
    await seed({ relDirs: ['', 'packages/a', 'packages/b', 'packages/c'] });
    await openSessionMenu();

    fireEvent.change(screen.getByRole('searchbox', { name: 'Find a script' }), {
      target: { value: 'test' },
    });

    expect(screen.getByRole('button', { name: /packages\/c/u }).getAttribute('aria-expanded')).toBe(
      'true',
    );
  });
});

describe('Run all services', () => {
  const seedTwoServices = () => {
    store.setState({
      projectScripts: {
        [harborline.id]: [
          {
            id: brandId<ProjectScriptId>({ value: 'saved-api' }),
            projectId: paymentsApi.id,
            name: 'dev api',
            body: 'pnpm dev --filter api',
            sortOrder: 0,
            createdAt: brandId<IsoDateTime>({ value: '2026-10-01T09:00:00.000Z' }),
            updatedAt: brandId<IsoDateTime>({ value: '2026-10-01T09:00:00.000Z' }),
          },
        ],
      },
    });
  };

  it('is offered in a session that has more than one service', async () => {
    seedTwoServices();
    await openSessionMenu();

    expect(await screen.findByRole('button', { name: 'Run all services' })).toBeDefined();
  });

  it('is not offered without a session, which records no run to show or stop', async () => {
    seedTwoServices();
    await openRunMenu({ sessionId: null, worktreePath: paymentsApi.rootPath });
    await screen.findAllByRole('option', { name: 'test' });

    expect(screen.getByRole('option', { name: 'dev api' })).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Run all services' })).toBeNull();
  });
});

describe('the Run menu without a session', () => {
  it('runs a script of the workspace folder in the workspace terminal', async () => {
    await openRunMenu({ sessionId: null, worktreePath: paymentsApi.rootPath });

    expect(await screen.findAllByRole('option', { name: 'test' })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Run test' }));

    const tabs = Object.values(store.getState().terminalTabs).flat();
    expect(tabs).toHaveLength(1);
    expect(tabs[0]?.cwd).toBe(paymentsApi.rootPath);
  });

  it('draws nothing for a folder that is no project of the workspace', () => {
    render(
      <ToastProvider>
        <TerminalRunMenu
          sessionId={null}
          workspaceId={harborline.id}
          worktreePath="/elsewhere"
          projectName={paymentsApi.name}
        />
      </ToastProvider>,
    );

    expect(screen.queryByRole('button', { name: 'Run a script' })).toBeNull();
  });
});
