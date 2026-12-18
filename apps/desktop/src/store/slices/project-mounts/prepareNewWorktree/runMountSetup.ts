import type { MountId, SessionId } from '@goodboy/types';
import type { GetFn } from '../types';
import type { RunSetupParams, RunSetupResult } from '.';

type Params = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly mountId: MountId;
};

export const SETUP_TIMEOUT_MS = 600_000;

export const runMountSetup =
  ({ get, sessionId, mountId }: Params) =>
  async ({ command, cwd }: RunSetupParams): Promise<RunSetupResult> => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timedOut = new Promise<RunSetupResult>((resolve) => {
      timer = setTimeout(
        () => resolve({ exitCode: -1, output: 'it took longer than 10 minutes' }),
        SETUP_TIMEOUT_MS,
      );
    });
    const ran = get()
      .runDiscoveredScript({
        sessionId,
        scriptId: `setup:${mountId}`,
        name: 'Setup',
        command,
        cwd,
        mountId,
      })
      .then((result) => ({
        exitCode: result.exitCode,
        output: result.stderr === '' ? result.stdout : result.stderr,
      }));
    try {
      return await Promise.race([ran, timedOut]);
    } finally {
      clearTimeout(timer);
    }
  };
