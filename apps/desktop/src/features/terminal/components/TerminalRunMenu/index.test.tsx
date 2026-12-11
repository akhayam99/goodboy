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
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);
vi.mock('../../../../shared/components/GenericTerminalPanel/LazyGenericTerminalPanel', () => ({
  LazyGenericTerminalPanel: () => <div data-testid="terminal-panel" />,
}));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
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
import { TerminalRunMenu } from '.';

const session = sessionOf({ goal: 'Retry the webhook' });
const payments = mountOf({ session, project: paymentsApi });

const group = {
  source: 'package-json' as const,
  packageName: 'payments-api',
  relDir: '',
  manager: 'pnpm',
  scripts: [
    { name: 'dev', command: 'vite' },
    { name: 'test', command: 'vitest run' },
    { name: 'knip', command: 'knip' },
  ],
};

const savedScript: ProjectScript = {
  id: brandId<ProjectScriptId>({ value: 'saved-1' }),
  projectId: paymentsApi.id,
  name: 'copy env',
  body: 'cp .env.example .env',
  sortOrder: 0,
  createdAt: brandId<IsoDateTime>({ value: '2026-10-01T09:00:00.000Z' }),
  updatedAt: brandId<IsoDateTime>({ value: '2026-10-01T09:00:00.000Z' }),
};

const knipKey = discoveredScriptId({
  worktreePath: payments.worktreePath,
  source: 'package-json',
  relDir: '',
  name: 'knip',
});

const devPin = scriptPinId({ source: 'package-json', relDir: '', name: 'dev', savedId: null });

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({
    terminal_open: null,
    terminal_write: null,
    terminal_close: null,
    terminal_list_live: [],
    monitor_snapshot: null,
    process_ledger_list: [],
    monitor_watched_ports: [],
    project_scripts_scan: [group],
  });
  store.setState({
    workspaces: [harborline],
    currentWorkspaceId: harborline.id,
    projects: [paymentsApi],
    sessions: [session],
    sessionProjectMounts: { [session.id]: [payments] },
    projectScripts: { [harborline.id]: [savedScript] },
    terminalTabs: {},
    settings: { [scriptPinsKey({ projectId: paymentsApi.id })]: JSON.stringify([devPin]) },
    loadScriptPins: async () => undefined,
  });
  await act(async () => {
    store.getState().navigate({ to: sessionPlace({ sessionId: session.id }) });
  });
});

afterEach(() => {
  cleanup();
});

const renderMenu = () =>
  render(
    <ToastProvider>
      <TerminalRunMenu
        sessionId={session.id}
        workspaceId={harborline.id}
        worktreePath={payments.worktreePath}
        projectName={paymentsApi.name}
      />
    </ToastProvider>,
  );

const openMenu = async () => {
  renderMenu();
  fireEvent.click(screen.getByRole('button', { name: 'Run a script' }));
  return screen.findByRole('dialog', { name: 'Run a script' });
};

const labelsOf = ({ groupName }: { readonly groupName: string }): string[] =>
  within(screen.getByRole('group', { name: groupName }))
    .getAllByRole('option')
    .map((option) => option.getAttribute('aria-label') ?? '');

type StepParams = {
  readonly name: string;
};

type KeyParams = {
  readonly key: string;
};

const pressKey = ({ key }: KeyParams): void => {
  fireEvent.keyDown(document.activeElement ?? document.body, { key });
};

const stepTo = ({ name }: StepParams): void => {
  const names = screen.getAllByRole('option').map((option) => option.getAttribute('aria-label'));
  const steps = names.indexOf(name) - names.indexOf('dev');
  for (let step = 0; step < steps; step += 1) {
    pressKey({ key: 'ArrowDown' });
  }
};

describe('the Run menu', () => {
  it('lists the pinned scripts of the project first', async () => {
    await openMenu();

    expect(labelsOf({ groupName: 'Pinned' })).toEqual(['dev']);
    expect(labelsOf({ groupName: 'package.json' })).toEqual(['test', 'knip']);
  });

  it('groups the saved commands apart from the manifest scripts', async () => {
    await openMenu();

    expect(labelsOf({ groupName: 'Saved commands' })).toEqual(['copy env']);
  });

  it('filters every group with the search', async () => {
    await openMenu();

    fireEvent.change(screen.getByRole('searchbox', { name: 'Find a script' }), {
      target: { value: 'kni' },
    });

    expect(screen.queryByRole('group', { name: 'Pinned' })).toBeNull();
    expect(labelsOf({ groupName: 'package.json' })).toEqual(['knip']);
  });

  it('moves with the arrows and runs the selected row on Enter', async () => {
    await openMenu();

    expect(screen.getByRole('option', { name: 'dev' }).getAttribute('aria-selected')).toBe('true');
    stepTo({ name: 'test' });
    expect(screen.getByRole('option', { name: 'test' }).getAttribute('aria-selected')).toBe('true');
    pressKey({ key: 'Enter' });

    const [entry] = Object.entries(store.getState().terminalRuns);
    expect(entry?.[1]).toMatchObject({ scriptName: 'test', phase: 'waiting' });
  });

  it('sends the slash to the search and the P key to the pin', async () => {
    const toggleScriptPin = vi.fn().mockResolvedValue(undefined);
    store.setState({ toggleScriptPin });
    await openMenu();

    stepTo({ name: 'test' });
    pressKey({ key: 'p' });
    expect(toggleScriptPin).toHaveBeenCalledWith({
      projectId: paymentsApi.id,
      pinId: scriptPinId({ source: 'package-json', relDir: '', name: 'test', savedId: null }),
    });

    pressKey({ key: '/' });
    expect(document.activeElement).toBe(screen.getByRole('searchbox', { name: 'Find a script' }));
  });

  it('shows a running script and the last result of another', async () => {
    store.setState({
      terminalRuns: {
        'tab-1': {
          scriptName: 'dev',
          projectName: paymentsApi.name,
          sessionId: session.id,
          startedAt: Date.now() - 5_000,
          phase: 'quiet',
          url: null,
          exitCode: null,
          tail: [],
        },
      },
      scriptRuns: {
        [session.id]: {
          [knipKey]: {
            status: 'error',
            result: { stdout: '', stderr: '', exitCode: 1 },
            runId: 'run-1',
            startedAt: Date.now() - 60_000,
            completedAt: Date.now() - 50_000,
          },
        },
      },
    });
    await openMenu();

    expect(screen.getAllByRole('button', { name: 'Stop dev' })).toHaveLength(1);
    expect(screen.getAllByText('1 running')).toHaveLength(1);
  });

  it('opens from the window event that the terminal key sends', async () => {
    renderMenu();

    await act(async () => {
      dispatchWindowEvent({ name: 'goodboy:open-run-menu' });
    });

    expect(await screen.findAllByRole('dialog', { name: 'Run a script' })).toHaveLength(1);
  });
});
