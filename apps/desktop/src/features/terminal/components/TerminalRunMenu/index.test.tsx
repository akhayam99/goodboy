// @vitest-environment happy-dom

const scriptDb = vi.hoisted(() => ({
  list: vi.fn(),
  upsert: vi.fn(),
  remove: vi.fn(),
}));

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
    listProjectScripts: scriptDb.list,
    upsertProjectScript: scriptDb.upsert,
    deleteProjectScript: scriptDb.remove,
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
import { RUN_MENU_PENDING_MS, requestRunMenu } from '../../runMenuRequest';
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
  scriptDb.list.mockReset().mockResolvedValue([savedScript]);
  scriptDb.upsert.mockReset().mockResolvedValue(undefined);
  scriptDb.remove.mockReset().mockResolvedValue(undefined);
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

describe('the saved commands of the Run menu, from useSavedCommands', () => {
  it('types every line of a saved command, not only the first', async () => {
    const body = '#!/usr/bin/env bash\nset -euo pipefail\npnpm install\npnpm test';
    store.setState({ projectScripts: { [harborline.id]: [{ ...savedScript, body }] } });
    await openMenu();

    stepTo({ name: 'copy env' });
    pressKey({ key: 'Enter' });

    const [tab] = Object.values(store.getState().terminalTabs).flat();
    expect(tab?.prefill).toBe(`\u001B[200~bash -c '${body}'\u001B[201~\r`);
  });

  const openRowMenu = async () => {
    await openMenu();
    fireEvent.click(screen.getByRole('button', { name: 'More actions for copy env' }));
  };

  it('offers Edit and Delete on a saved command and on nothing else', async () => {
    await openMenu();

    expect(screen.getAllByRole('button', { name: /^More actions for / })).toHaveLength(1);
    screen.getByRole('button', { name: 'More actions for copy env' });
  });

  it('edits a saved command in place and keeps its id', async () => {
    await openRowMenu();
    fireEvent.click(await screen.findByRole('menuitem', { name: /Edit command/ }));

    const editor = await screen.findByRole('region', { name: 'Edit a command' });
    const name = within(editor).getByRole('textbox', { name: 'Script name' });
    expect(name).toHaveProperty('value', 'copy env');
    fireEvent.change(name, { target: { value: 'copy env file' } });
    fireEvent.click(within(editor).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(scriptDb.upsert).toHaveBeenCalledTimes(1));
    expect(scriptDb.upsert.mock.calls[0]?.[0]).toMatchObject({
      script: { id: savedScript.id, projectId: paymentsApi.id, name: 'copy env file' },
    });
  });

  it('deletes a saved command at once, and Undo brings the same one back', async () => {
    await openRowMenu();
    fireEvent.click(await screen.findByRole('menuitem', { name: /Delete command/ }));

    await waitFor(() => expect(scriptDb.remove).toHaveBeenCalledTimes(1));
    expect(scriptDb.remove.mock.calls[0]?.[0]).toMatchObject({ scriptId: savedScript.id });
    await waitFor(() => expect(store.getState().projectScripts[harborline.id]).toEqual([]));

    const restoreScript = vi.fn(async () => undefined);
    act(() => store.setState({ restoreScript }));
    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
    await waitFor(() =>
      expect(restoreScript).toHaveBeenCalledWith({
        workspaceId: harborline.id,
        script: savedScript,
      }),
    );
  });

  it('keeps the command and says so when the delete fails', async () => {
    scriptDb.remove.mockRejectedValueOnce(new Error('database is locked'));
    await openRowMenu();
    fireEvent.click(await screen.findByRole('menuitem', { name: /Delete command/ }));

    expect(await screen.findByText("Couldn't delete copy env")).toBeDefined();
    expect(store.getState().projectScripts[harborline.id]).toEqual([savedScript]);
  });

  it('deletes on Retry once the write works again', async () => {
    scriptDb.remove.mockRejectedValueOnce(new Error('database is locked'));
    await openRowMenu();
    fireEvent.click(await screen.findByRole('menuitem', { name: /Delete command/ }));
    await screen.findByText("Couldn't delete copy env");

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => expect(scriptDb.remove).toHaveBeenCalledTimes(2));
    expect(scriptDb.remove.mock.calls[1]?.[0]).toMatchObject({ scriptId: savedScript.id });
    await waitFor(() => expect(store.getState().projectScripts[harborline.id]).toEqual([]));
  });
});

describe('a request for the Run menu of one mount', () => {
  const OTHER = '/worktrees/payments-api-other';

  const renderAt = ({ worktreePath }: { readonly worktreePath: string }) =>
    render(
      <ToastProvider>
        <TerminalRunMenu
          sessionId={session.id}
          workspaceId={harborline.id}
          worktreePath={worktreePath}
          projectName={paymentsApi.name}
        />
      </ToastProvider>,
    );

  it('opens the menu of the terminal that shows that mount', async () => {
    renderAt({ worktreePath: payments.worktreePath });

    await act(async () => {
      requestRunMenu({ target: { sessionId: session.id, worktreePath: payments.worktreePath } });
    });

    expect(await screen.findAllByRole('dialog', { name: 'Run a script' })).toHaveLength(1);
  });

  it('asks the store for that mount terminal and leaves the menu of another mount closed', async () => {
    const openMountTerminal = vi.fn();
    store.setState({ openMountTerminal });
    renderAt({ worktreePath: payments.worktreePath });

    await act(async () => {
      requestRunMenu({ target: { sessionId: session.id, worktreePath: OTHER } });
    });

    expect(openMountTerminal).toHaveBeenCalledWith(session.id, OTHER);
    expect(screen.queryByRole('dialog', { name: 'Run a script' })).toBeNull();
  });

  it('opens the menu of that mount once its terminal mounts', async () => {
    await act(async () => {
      requestRunMenu({ target: { sessionId: session.id, worktreePath: payments.worktreePath } });
    });

    renderAt({ worktreePath: OTHER });
    expect(screen.queryByRole('dialog', { name: 'Run a script' })).toBeNull();
    cleanup();
    renderAt({ worktreePath: payments.worktreePath });

    expect(await screen.findAllByRole('dialog', { name: 'Run a script' })).toHaveLength(1);
  });

  it('forgets a request that no terminal served, so the menu does not pop open later', async () => {
    vi.useFakeTimers();
    try {
      await act(async () => {
        requestRunMenu({ target: { sessionId: session.id, worktreePath: payments.worktreePath } });
        await vi.advanceTimersByTimeAsync(RUN_MENU_PENDING_MS + 1);
      });
    } finally {
      vi.useRealTimers();
    }

    renderAt({ worktreePath: payments.worktreePath });
    await act(async () => undefined);

    expect(screen.queryByRole('dialog', { name: 'Run a script' })).toBeNull();
  });
});
