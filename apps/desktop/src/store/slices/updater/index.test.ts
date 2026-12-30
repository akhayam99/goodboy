// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { checkMock, relaunchMock, invokeMock, platformMock } = vi.hoisted(() => ({
  platformMock: vi.fn(() => 'darwin'),
  checkMock: vi.fn(),
  relaunchMock: vi.fn(async () => undefined),
  invokeMock: vi.fn(async (_command: string, _args?: unknown): Promise<unknown> => null),
}));

vi.mock('@tauri-apps/plugin-updater', () => ({ check: checkMock }));
vi.mock('@tauri-apps/plugin-process', () => ({ relaunch: relaunchMock }));
vi.mock('@tauri-apps/api/core', () => ({ invoke: invokeMock }));
vi.mock('../../../shared/platform', () => ({ currentPlatform: platformMock }));

import { createUpdaterSlice } from './index';
import { updaterInitialState, type UpdaterState } from './state';
import { setPendingUpdate } from './pendingUpdate';

type HarnessOptions = {
  readonly autoDownload?: string | null;
};

function harness({ autoDownload = 'false' }: HarnessOptions = {}) {
  let state: UpdaterState = { ...updaterInitialState };
  const set = (p: Partial<UpdaterState> | ((s: UpdaterState) => Partial<UpdaterState>)) => {
    state = { ...state, ...(typeof p === 'function' ? p(state) : p) };
  };
  const reportError = vi.fn(async () => undefined);
  const loadSetting = vi.fn(async () => autoDownload);
  const loadChangelogUpcoming = vi.fn(async () => undefined);
  const get = (): unknown => ({
    ...state,
    reportError,
    loadSetting,
    loadChangelogUpcoming,
    downloadUpdate: slice.downloadUpdate,
  });
  const slice = createUpdaterSlice({ set: set as never, get: get as never });
  return { slice, getState: () => state, reportError, loadSetting, loadChangelogUpcoming };
}

describe('updater slice', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setPendingUpdate(null);
  });

  it('marks uptodate when no update is available', async () => {
    checkMock.mockResolvedValue(null);
    const { slice, getState } = harness();
    await slice.checkForUpdates();
    expect(getState().updaterStatus).toBe('uptodate');
    expect(getState().updateVersion).toBeNull();
  });

  it('marks available with the version when an update exists, without downloading by default', async () => {
    checkMock.mockResolvedValue({ version: '0.2.0', downloadAndInstall: vi.fn() });
    const { slice, getState } = harness();
    await slice.checkForUpdates();
    expect(getState().updaterStatus).toBe('available');
    expect(getState().updateVersion).toBe('0.2.0');
  });

  it('starts loading the changelog of the update without waiting for it', async () => {
    checkMock.mockResolvedValue({ version: '0.2.0', downloadAndInstall: vi.fn() });
    const { slice, loadChangelogUpcoming } = harness();
    await slice.checkForUpdates();
    expect(loadChangelogUpcoming).toHaveBeenCalledWith({ target: '0.2.0' });
  });

  it('records an error when the check fails', async () => {
    checkMock.mockRejectedValue(new Error('network down'));
    const { slice, getState } = harness();
    await slice.checkForUpdates();
    expect(getState().updaterStatus).toBe('error');
    expect(getState().updateFailure).toEqual({ phase: 'check', message: 'network down' });
  });

  it('keeps a known update available when a later check fails, without reporting it', async () => {
    checkMock.mockResolvedValueOnce({ version: '0.2.0', downloadAndInstall: vi.fn() });
    const { slice, getState, reportError } = harness();
    await slice.checkForUpdates();
    checkMock.mockRejectedValueOnce(new Error('offline'));
    await slice.checkForUpdates();
    expect(getState().updaterStatus).toBe('available');
    expect(getState().updateFailure?.phase).toBe('check');
    expect(reportError).not.toHaveBeenCalled();
  });

  it('stamps the time of a successful check', async () => {
    checkMock.mockResolvedValue(null);
    const { slice, getState } = harness();
    await slice.checkForUpdates();
    expect(getState().updateCheckedAt).not.toBeNull();
  });

  it('downloads in the background when an update is found and autoDownload is not disabled', async () => {
    const download = vi.fn(async () => undefined);
    checkMock.mockResolvedValue({ version: '0.2.0', download, body: '' });
    const { slice, getState } = harness({ autoDownload: 'true' });
    await slice.checkForUpdates();
    await vi.waitFor(() => expect(getState().updaterStatus).toBe('ready'));
    expect(download).toHaveBeenCalled();
  });

  it('does not download in the background when autoDownload is disabled', async () => {
    const download = vi.fn(async () => undefined);
    checkMock.mockResolvedValue({ version: '0.2.0', download, body: '' });
    const { slice, getState } = harness({ autoDownload: 'false' });
    await slice.checkForUpdates();
    expect(download).not.toHaveBeenCalled();
    expect(getState().updaterStatus).toBe('available');
  });

  it('downloadUpdate moves available to ready and parses the notes', async () => {
    const download = vi.fn(async () => undefined);
    checkMock.mockResolvedValue({
      version: '0.2.0',
      download,
      body: 'A short opening sentence.',
    });
    const { slice, getState } = harness({ autoDownload: 'false' });
    await slice.checkForUpdates();
    await slice.downloadUpdate();
    expect(getState().updaterStatus).toBe('ready');
    expect(getState().updateNotes?.version).toBe('0.2.0');
  });

  it('downloadUpdate reports progress while it downloads and clears it when ready', async () => {
    const probe: { read: () => UpdaterState | null } = { read: () => null };
    let seen: unknown = null;
    const download = vi.fn(async (onEvent?: (event: unknown) => void) => {
      onEvent?.({ event: 'Started', data: { contentLength: 200 } });
      onEvent?.({ event: 'Progress', data: { chunkLength: 50 } });
      seen = probe.read()?.updateProgress ?? null;
    });
    checkMock.mockResolvedValue({ version: '0.2.0', download, body: '' });
    const { slice, getState } = harness({ autoDownload: 'false' });
    probe.read = getState;
    await slice.checkForUpdates();
    await slice.downloadUpdate();
    expect(seen).toEqual({ downloaded: 50, total: 200 });
    expect(getState().updateProgress).toBeNull();
  });

  it('downloadUpdate drops the progress and keeps the failure when the download fails', async () => {
    const download = vi.fn(async () => {
      throw new Error('network down');
    });
    checkMock.mockResolvedValue({ version: '0.2.0', download, body: '' });
    const { slice, getState } = harness({ autoDownload: 'false' });
    await slice.checkForUpdates();
    await slice.downloadUpdate();
    expect(getState().updaterStatus).toBe('available');
    expect(getState().updateProgress).toBeNull();
    expect(getState().updateFailure?.phase).toBe('download');
  });

  it('drops the answer of a check older than the last one', async () => {
    let answerFirst: (value: unknown) => void = () => undefined;
    checkMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          answerFirst = resolve;
        }),
    );
    checkMock.mockResolvedValueOnce(null);
    const { slice, getState } = harness();
    const first = slice.checkForUpdates();
    await slice.checkForUpdates();
    answerFirst({ version: '0.2.0', download: vi.fn(), body: '' });
    await first;
    expect(getState().updaterStatus).toBe('uptodate');
    expect(getState().updateVersion).toBeNull();
  });

  it('keeps a downloaded update ready when a later check finds the same version', async () => {
    const download = vi.fn(async () => undefined);
    const install = vi.fn(async () => undefined);
    checkMock.mockResolvedValueOnce({ version: '0.2.0', download, install, body: '' });
    const { slice, getState } = harness({ autoDownload: 'false' });
    await slice.checkForUpdates();
    await slice.downloadUpdate();
    const sameAgain = { version: '0.2.0', download: vi.fn(), install: vi.fn(), body: '' };
    checkMock.mockResolvedValueOnce(sameAgain);
    await slice.checkForUpdates();
    expect(getState().updaterStatus).toBe('ready');
    await slice.applyUpdate();
    expect(install).toHaveBeenCalledTimes(1);
    expect(sameAgain.install).not.toHaveBeenCalled();
    expect(invokeMock.mock.calls.map((call) => call[0])).toContain('restart_prepare');
  });

  it('downloadUpdate falls back to available on failure', async () => {
    const download = vi.fn().mockRejectedValueOnce(new Error('connection reset'));
    checkMock.mockResolvedValue({ version: '0.2.0', download, body: '' });
    const { slice, getState } = harness({ autoDownload: 'false' });
    await slice.checkForUpdates();
    await slice.downloadUpdate();
    expect(getState().updaterStatus).toBe('available');
    expect(getState().updateFailure).toEqual({ phase: 'download', message: 'connection reset' });
  });

  it('asks for the update again on a retry, so a corrected address is used', async () => {
    const refused = vi
      .fn()
      .mockRejectedValue(new Error('Download request failed with status: 403 Forbidden'));
    const corrected = vi.fn(async () => undefined);
    checkMock.mockResolvedValueOnce({ version: '0.2.0', download: refused, body: '' });
    const { slice, getState } = harness({ autoDownload: 'false' });
    await slice.checkForUpdates();
    await slice.downloadUpdate();
    expect(getState().updateFailure?.phase).toBe('download');

    checkMock.mockResolvedValueOnce({ version: '0.2.0', download: corrected, body: '' });
    await slice.downloadUpdate();
    expect(refused).toHaveBeenCalledTimes(1);
    expect(corrected).toHaveBeenCalledTimes(1);
    expect(getState().updaterStatus).toBe('ready');
    expect(getState().updateFailure).toBeNull();
  });

  it('downloadUpdate prefetches the after picture of a New entry with an image', async () => {
    const download = vi.fn(async () => undefined);
    const body = [
      'A short opening sentence.',
      '',
      '### New',
      '',
      '#### A picture worth a look',
      '<!-- gb area=app image=scroll-fade pr=1 -->',
      '',
      'It looks different now.',
    ].join('\n');
    checkMock.mockResolvedValue({ version: '0.2.0', download, body });
    const { slice } = harness({ autoDownload: 'false' });
    await slice.checkForUpdates();
    await slice.downloadUpdate();

    expect(invokeMock).toHaveBeenCalledWith('changelog_image', {
      version: '0.2.0',
      file: 'scroll-fade-after-dark.webp',
    });
    expect(invokeMock).toHaveBeenCalledWith('changelog_image', {
      version: '0.2.0',
      file: 'scroll-fade-after-light.webp',
    });
    expect(invokeMock).not.toHaveBeenCalledWith('changelog_image', {
      version: '0.2.0',
      file: 'scroll-fade-before-dark.webp',
    });
  });

  it('applyUpdate installs only, without downloading again, once the update is ready', async () => {
    const download = vi.fn(async () => undefined);
    const install = vi.fn(async () => undefined);
    const downloadAndInstall = vi.fn(async () => undefined);
    checkMock.mockResolvedValue({
      version: '0.2.0',
      download,
      install,
      downloadAndInstall,
      body: '',
    });
    const { slice, getState } = harness({ autoDownload: 'false' });
    await slice.checkForUpdates();
    await slice.downloadUpdate();
    await slice.applyUpdate();
    expect(install).toHaveBeenCalledOnce();
    expect(downloadAndInstall).not.toHaveBeenCalled();
    expect(relaunchMock).toHaveBeenCalled();
    expect(getState().updaterStatus).toBe('downloading');
  });

  it('records download progress from the updater events when downloading in the foreground', async () => {
    const downloadAndInstall = vi.fn(async (onEvent: (event: unknown) => void) => {
      onEvent({ event: 'Started', data: { contentLength: 200 } });
      onEvent({ event: 'Progress', data: { chunkLength: 50 } });
      onEvent({ event: 'Progress', data: { chunkLength: 34 } });
    });
    relaunchMock.mockImplementationOnce(() => new Promise(() => undefined));
    checkMock.mockResolvedValue({ version: '0.2.0', downloadAndInstall });
    const { slice, getState } = harness();
    await slice.checkForUpdates();
    void slice.applyUpdate();
    await vi.waitFor(() =>
      expect(getState().updateProgress).toEqual({ downloaded: 84, total: 200 }),
    );
  });

  it('keeps the pending update and reports a retryable failure when install fails', async () => {
    const downloadAndInstall = vi
      .fn()
      .mockRejectedValueOnce(new Error('connection reset'))
      .mockResolvedValueOnce(undefined);
    checkMock.mockResolvedValue({ version: '0.2.0', downloadAndInstall });
    const { slice, getState, reportError } = harness();
    await slice.checkForUpdates();
    await slice.applyUpdate();
    expect(getState().updaterStatus).toBe('available');
    expect(getState().updateFailure).toEqual({ phase: 'install', message: 'connection reset' });
    expect(reportError).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Couldn't install 0.2.0",
        recovery: { action: { kind: 'retry-update' } },
      }),
    );
    await slice.applyUpdate();
    expect(checkMock).toHaveBeenCalledTimes(1);
    expect(downloadAndInstall).toHaveBeenCalledTimes(2);
    expect(relaunchMock).toHaveBeenCalled();
  });

  it('lands a relaunch failure in the install failure', async () => {
    relaunchMock.mockRejectedValueOnce(new Error('relaunch refused'));
    checkMock.mockResolvedValue({
      version: '0.2.0',
      downloadAndInstall: vi.fn(async () => undefined),
    });
    const { slice, getState } = harness();
    await slice.checkForUpdates();
    await slice.applyUpdate();
    expect(getState().updateFailure).toEqual({ phase: 'install', message: 'relaunch refused' });
  });

  it('installs and relaunches when an update is pending and not yet downloaded', async () => {
    const downloadAndInstall = vi.fn(async () => undefined);
    checkMock.mockResolvedValue({ version: '0.2.0', downloadAndInstall });
    const { slice, getState } = harness();
    await slice.checkForUpdates();
    await slice.applyUpdate();
    expect(downloadAndInstall).toHaveBeenCalled();
    expect(relaunchMock).toHaveBeenCalled();
    expect(getState().updaterStatus).toBe('downloading');
  });

  it('marks the running agents for resume before the update relaunches', async () => {
    const downloadAndInstall = vi.fn(async () => undefined);
    checkMock.mockResolvedValue({ version: '0.2.0', downloadAndInstall });
    const { slice } = harness();
    await slice.checkForUpdates();
    await slice.applyUpdate();
    const prepareOrder = invokeMock.mock.calls.findIndex(
      (call: ReadonlyArray<unknown>) => call[0] === 'restart_prepare',
    );
    expect(prepareOrder).toBeGreaterThanOrEqual(0);
    expect(invokeMock.mock.invocationCallOrder[prepareOrder]).toBeLessThan(
      relaunchMock.mock.invocationCallOrder[0] ?? 0,
    );
    expect(invokeMock).toHaveBeenCalledWith('db_execute', expect.anything());
  });

  it('never relaunches when the running agents could not be marked for resume', async () => {
    invokeMock.mockImplementation(async (command: string) => {
      if (command === 'restart_prepare') {
        throw new Error('prepare refused');
      }
      return null;
    });
    const { slice } = harness();
    await expect(slice.relaunchApp()).rejects.toThrow('prepare refused');
    expect(relaunchMock).not.toHaveBeenCalled();
    expect(invokeMock).toHaveBeenCalledWith('restart_abort');
    invokeMock.mockImplementation(async () => null);
  });

  it('lets the next run go on when the relaunch fails', async () => {
    relaunchMock.mockRejectedValueOnce(new Error('relaunch refused'));
    const { slice } = harness();
    await expect(slice.relaunchApp()).rejects.toThrow('relaunch refused');
    expect(invokeMock).toHaveBeenCalledWith('restart_abort');
  });

  describe('on Windows, where the app ends inside the install', () => {
    const stepsOf = ({ install }: { readonly install: () => Promise<void> }) => {
      const steps: string[] = [];
      const step = (name: string) => async (): Promise<null> => {
        steps.push(name);
        return null;
      };
      platformMock.mockReturnValue('win32');
      invokeMock.mockImplementation(async (command: string) => {
        if (command.startsWith('restart_')) {
          steps.push(command);
        }
        return null;
      });
      relaunchMock.mockImplementation(async () => {
        steps.push('relaunch');
      });
      checkMock.mockResolvedValue({
        version: '0.2.0',
        body: '',
        download: step('download'),
        install: async () => {
          steps.push('install');
          await install();
        },
        downloadAndInstall: step('downloadAndInstall'),
      });
      return steps;
    };

    afterEach(() => {
      platformMock.mockReturnValue('darwin');
      invokeMock.mockImplementation(async () => null);
      relaunchMock.mockImplementation(async () => undefined);
    });

    it('downloads while the agents work and marks them for resume before it installs', async () => {
      const steps = stepsOf({ install: async () => undefined });
      const { slice } = harness();
      await slice.checkForUpdates();
      await slice.applyUpdate();
      expect(steps).toEqual(['download', 'restart_prepare', 'install']);
    });

    it('installs what is already downloaded in the same order', async () => {
      const steps = stepsOf({ install: async () => undefined });
      const { slice } = harness();
      await slice.checkForUpdates();
      await slice.downloadUpdate();
      await slice.applyUpdate();
      expect(steps).toEqual(['download', 'restart_prepare', 'install']);
    });

    it('starts again when the installer is refused, so the agents come back, and says it', async () => {
      const steps = stepsOf({ install: async () => Promise.reject(new Error('access denied')) });
      const { slice, getState, reportError } = harness();
      await slice.checkForUpdates();
      await slice.applyUpdate();
      expect(steps).toEqual(['download', 'restart_prepare', 'install', 'relaunch']);
      expect(getState().updateFailure).toEqual({ phase: 'install', message: 'access denied' });
      expect(reportError).toHaveBeenCalledOnce();
      expect(reportError.mock.invocationCallOrder[0]).toBeLessThan(
        relaunchMock.mock.invocationCallOrder[0] ?? 0,
      );
    });

    it('finds the update again on Retry, after the app started anew', async () => {
      const steps = stepsOf({ install: async () => undefined });
      const { slice, getState } = harness();
      await slice.applyUpdate();
      expect(steps).toEqual(['download', 'restart_prepare', 'install']);
      expect(getState().updateVersion).toBe('0.2.0');
    });

    it('says why when Retry can not reach the list, and offers it again', async () => {
      const steps = stepsOf({ install: async () => undefined });
      checkMock.mockRejectedValue(new Error('offline'));
      const { slice, getState, reportError } = harness();
      await slice.applyUpdate();
      expect(steps).toEqual([]);
      expect(getState().updateFailure).toEqual({ phase: 'check', message: 'offline' });
      expect(reportError).toHaveBeenCalledWith(
        expect.objectContaining({ recovery: { action: { kind: 'retry-update' } } }),
      );
    });

    it('touches no agent when the download fails', async () => {
      const steps = stepsOf({ install: async () => undefined });
      checkMock.mockResolvedValue({
        version: '0.2.0',
        download: vi.fn().mockRejectedValue(new Error('connection reset')),
      });
      const { slice, getState } = harness();
      await slice.checkForUpdates();
      await slice.applyUpdate();
      expect(steps).toEqual([]);
      expect(getState().updaterStatus).toBe('available');
      expect(getState().updateFailure).toEqual({ phase: 'install', message: 'connection reset' });
    });

    it('never installs when the running agents could not be marked for resume', async () => {
      const steps = stepsOf({ install: async () => undefined });
      invokeMock.mockImplementation(async (command: string) => {
        if (command === 'restart_prepare') {
          throw new Error('prepare refused');
        }
        return null;
      });
      const { slice, getState } = harness();
      await slice.checkForUpdates();
      await slice.applyUpdate();
      expect(steps).toEqual(['download']);
      expect(getState().updateFailure).toEqual({ phase: 'install', message: 'prepare refused' });
    });
  });

  it('relaunches the app on request', async () => {
    const { slice } = harness();
    await slice.relaunchApp();
    expect(relaunchMock).toHaveBeenCalledOnce();
  });

  it('toggles the queued-until-idle flag', () => {
    const { slice, getState } = harness();
    slice.setUpdateQueuedUntilIdle({ queued: true });
    expect(getState().updateQueuedUntilIdle).toBe(true);
    slice.setUpdateQueuedUntilIdle({ queued: false });
    expect(getState().updateQueuedUntilIdle).toBe(false);
  });
});
