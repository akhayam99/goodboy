// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
const insertSettingIfAbsent = vi.hoisted(() => vi.fn(async (_params: unknown) => true));
vi.mock('@goodboy/db', async () =>
  (await import('../../../store/storyHarness')).dbModuleMock({ insertSettingIfAbsent }),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { brandId, type MountId } from '@goodboy/types';
import { TEST_NOW, aSession, aWorkspace, anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import { WorktreeSetupOffer } from './index';

const SESSION = aSession({ workspaceId: aWorkspace({}).id }).id;
const MOUNT = brandId<MountId>({ value: 'mount-payments' });
const KEY = 'worktree.setup-offer.mount-payments';
const PATH = '/repos/payments-api/.goodboy/worktrees/retry-webhook';

const INSPECTED = {
  repoKey: 'payments',
  state: 'none',
  files: [],
  digest: null,
  digestBeforeSkills: null,
  isOutside: false,
  isTextHeld: false,
  hasHeldSkills: false,
  hasHeldAgents: false,
};

const offerJson = (patch: Record<string, unknown> = {}): string =>
  JSON.stringify({ command: 'pnpm install', carried: 2, skipped: 0, state: 'offered', ...patch });

const runDiscoveredScript = vi.fn();
const reportError = vi.fn(async () => undefined);
const saveSetting = vi.fn(async () => undefined);

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

const offered = (patch: Record<string, unknown> = {}) =>
  useAppStore.setState({ settings: { [KEY]: offerJson(patch) } });

const show = () =>
  render(
    <WorktreeSetupOffer
      sessionId={SESSION}
      mountId={MOUNT}
      worktreePath={PATH}
      projectName="payments-api"
      branch="retry-webhook"
    />,
  );

beforeEach(async () => {
  await resetStoryStore();
  vi.clearAllMocks();
  stubStoryInvoke({ repo_trust_inspect: INSPECTED });
  runDiscoveredScript.mockResolvedValue({ stdout: '', stderr: '', exitCode: 0 });
  useAppStore.setState({
    settings: { [KEY]: offerJson() },
    scriptRuns: {},
    loadSetting: async () => null,
    saveSetting,
    runDiscoveredScript,
    reportError,
  });
});

afterEach(cleanup);

describe('WorktreeSetupOffer', () => {
  it('shows what was copied and the proposed command, and runs nothing by itself', () => {
    show();

    screen.getByText('Worktree payments-api/retry-webhook is ready.');
    screen.getByText('Copied 2 files. Setup proposed: pnpm install.');
    screen.getByRole('button', { name: 'Run' });
    expect(runDiscoveredScript).not.toHaveBeenCalled();
  });

  it('says nothing once the setup ran fine', () => {
    offered({ state: 'done' });
    show();

    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByText(/Setup finished/)).toBeNull();
  });

  it('closes by itself once an agent worked in that folder', () => {
    useAppStore.setState({
      sessionPhaseRuns: {
        [SESSION]: [anAgent({ sessionId: SESSION, mountId: MOUNT, startedAt: TEST_NOW })],
      },
    });
    show();

    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Run' })).toBeNull();
  });

  it('saves the offer as done when an agent worked there, so deleting the agent never reopens it', async () => {
    useAppStore.setState({
      sessionPhaseRuns: {
        [SESSION]: [anAgent({ sessionId: SESSION, mountId: MOUNT, startedAt: TEST_NOW })],
      },
    });
    const view = show();

    await waitFor(() =>
      expect(saveSetting).toHaveBeenCalledWith(KEY, expect.stringContaining('"done"')),
    );
    act(() => {
      useAppStore.setState({
        settings: { [KEY]: offerJson({ state: 'done' }) },
        sessionPhaseRuns: { [SESSION]: [] },
      });
    });
    view.rerender(
      <WorktreeSetupOffer
        sessionId={SESSION}
        mountId={MOUNT}
        worktreePath={PATH}
        projectName="payments-api"
        branch="retry-webhook"
      />,
    );

    expect(screen.queryByRole('button', { name: 'Run' })).toBeNull();
  });

  it('stays open while the agents worked in another folder', () => {
    useAppStore.setState({
      sessionPhaseRuns: {
        [SESSION]: [
          anAgent({
            sessionId: SESSION,
            mountId: brandId<MountId>({ value: 'mount-notify' }),
            startedAt: TEST_NOW,
          }),
        ],
      },
    });
    show();

    screen.getByRole('button', { name: 'Run' });
  });

  it('runs the command in the worktree only on the click, then saves it as done', async () => {
    show();

    fireEvent.click(screen.getByRole('button', { name: 'Run' }));

    await waitFor(() =>
      expect(runDiscoveredScript).toHaveBeenCalledWith({
        sessionId: SESSION,
        scriptId: 'setup:mount-payments',
        name: 'Setup',
        command: 'pnpm install',
        cwd: PATH,
        mountId: MOUNT,
      }),
    );
    await waitFor(() =>
      expect(saveSetting).toHaveBeenCalledWith(KEY, expect.stringContaining('"done"')),
    );
  });

  it('says the setup ran when saving its done state fails', async () => {
    saveSetting.mockRejectedValueOnce(new Error('disk full'));
    show();

    fireEvent.click(screen.getByRole('button', { name: 'Run' }));

    await waitFor(() =>
      expect(reportError).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Setup ran, but its completion wasn't saved",
          recovery: { clause: 'check-state' },
          sessionId: SESSION,
        }),
      ),
    );
    expect(reportError).not.toHaveBeenCalledWith(
      expect.objectContaining({ recovery: { clause: 'nothing-changed' } }),
    );
  });

  it('keeps a held setup in sight after an agent worked there, until the person decides', () => {
    offered({ isHeld: true });
    useAppStore.setState({
      sessionPhaseRuns: {
        [SESSION]: [anAgent({ sessionId: SESSION, mountId: MOUNT, startedAt: TEST_NOW })],
      },
    });
    show();

    screen.getByText('Copied 2 files. Setup waits for you: pnpm install.');
    screen.getByRole('button', { name: 'Run' });
    expect(saveSetting).not.toHaveBeenCalled();
  });

  it('remembers on Run that this project may set up its new folders', async () => {
    offered({ isHeld: true });
    show();
    expect(insertSettingIfAbsent).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Run' }));

    await waitFor(() =>
      expect(insertSettingIfAbsent).toHaveBeenCalledWith(
        expect.objectContaining({
          key: 'repo_trust.entries',
          value: JSON.stringify([{ repoKey: 'payments', digest: 'setup', isTrusted: true }]),
        }),
      ),
    );
  });

  it('remembers nothing when the folder holds code from outside', async () => {
    stubStoryInvoke({ repo_trust_inspect: { ...INSPECTED, isOutside: true } });
    show();

    fireEvent.click(screen.getByRole('button', { name: 'Run' }));

    await waitFor(() => expect(runDiscoveredScript).toHaveBeenCalledTimes(1));
    expect(insertSettingIfAbsent).not.toHaveBeenCalled();
  });

  it('offers a retry with the last line of the failure and keeps the offer open', async () => {
    runDiscoveredScript.mockResolvedValue({
      stdout: '',
      stderr: 'ERR_PNPM_NO_LOCKFILE',
      exitCode: 1,
    });
    useAppStore.setState({
      scriptRuns: {
        [SESSION]: {
          'setup:mount-payments': {
            status: 'error',
            result: { stdout: '', stderr: 'resolving\nERR_PNPM_NO_LOCKFILE', exitCode: 1 },
            runId: 'run-1',
            startedAt: 1,
          },
        },
      },
    });
    show();

    screen.getByText('Setup failed: pnpm install');
    screen.getByText('ERR_PNPM_NO_LOCKFILE');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => expect(runDiscoveredScript).toHaveBeenCalledTimes(1));
    expect(saveSetting).not.toHaveBeenCalled();
  });

  it('puts Not now away without running anything', async () => {
    show();

    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));

    await waitFor(() =>
      expect(saveSetting).toHaveBeenCalledWith(KEY, expect.stringContaining('"dismissed"')),
    );
    expect(runDiscoveredScript).not.toHaveBeenCalled();
  });

  it('says nothing for a dismissed offer, and only reports the copy when there is no command', () => {
    offered({ state: 'dismissed' });
    const { unmount } = show();
    expect(screen.queryByRole('status')).toBeNull();
    unmount();

    offered({ command: null, skipped: 1 });
    show();

    screen.getByText('Copied 2 files. 1 file left where they were.');
    expect(screen.queryByRole('button', { name: 'Run' })).toBeNull();
    screen.getByRole('button', { name: 'Dismiss' });
  });

  it('shows the running line with its seconds and a Stop while the command runs', async () => {
    stubStoryInvoke({ workspace_script_cancel: null });
    useAppStore.setState({
      scriptRuns: {
        [SESSION]: {
          'setup:mount-payments': {
            status: 'pending',
            result: null,
            runId: 'run-1',
            startedAt: Date.now() - 12_000,
          },
        },
      },
    });

    show();

    const message = screen.getByText('Running pnpm install…');
    expect(screen.getByRole('status').textContent).toMatch(/^Running pnpm install… 1\ds/);
    const timer = within(message).getByText(/^1\ds$/);
    expect(timer.getAttribute('aria-hidden')).toBe('true');
    expect(screen.queryByRole('button', { name: 'Run' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Stop' }));

    await waitFor(() =>
      expect(useAppStore.getState().scriptRuns[SESSION]?.['setup:mount-payments']?.status).toBe(
        'cancelled',
      ),
    );
  });
});
