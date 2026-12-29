import { relaunch } from '@tauri-apps/plugin-process';
import { invokeCommand } from '../../../shared/lib/invokeCommand';

export const relaunchPrepared = async (): Promise<void> => {
  try {
    await relaunch();
  } catch (error) {
    await invokeCommand('restart_abort').catch(() => undefined);
    throw error;
  }
};
