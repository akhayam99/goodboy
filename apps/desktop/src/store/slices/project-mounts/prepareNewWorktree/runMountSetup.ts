import type { MountId, SessionId } from '@goodboy/types';
import { CHECK_STATE } from '../../notifications/errorRecovery';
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
    const scriptId = `setup:${mountId}`;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timedOut = new Promise<RunSetupResult>((resolve) => {
      timer = setTimeout(() => {
        get()
          .cancelScript(sessionId, scriptId)
          .catch((error: unknown) => {
            void get().reportError({
              recovery: CHECK_STATE,
              title: "Couldn't stop the setup",
              error,
              sessionId,
            });
          });
        resolve({ exitCode: -1, output: 'it took longer than 10 minutes' });
      }, SETUP_TIMEOUT_MS);
    });
    const ran = get()
      .runDiscoveredScript({
        sessionId,
        scriptId,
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
