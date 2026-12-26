import { PROVIDER_LIFECYCLE_COMMANDS } from '@goodboy/core/providers';
import { invokeCommand } from '../../shared/lib/invokeCommand';
import type { UnlistenFn } from '@tauri-apps/api/event';
import {
  type ProviderId,
  type ProviderLifecycleAction,
  type ProviderPlatform,
} from '@goodboy/types';
import { currentPlatform } from '../../shared/platform';
import { lifecycleOutputBuffer } from './lifecycleOutputBuffer';
import type { AuthState, ProviderStatus } from './providers';

export type LifecycleOutputPayload = {
  readonly runId: string;
  readonly providerId: ProviderId;
  readonly action: ProviderLifecycleAction;
  readonly data: string;
};

export type LifecycleExitPayload = {
  readonly runId: string;
  readonly providerId: ProviderId;
  readonly action: ProviderLifecycleAction;
  readonly exitCode: number;
  readonly status: ProviderStatus;
  readonly auth: AuthState;
};

export const resolveLifecycleCommand = (
  providerId: ProviderId,
  action: ProviderLifecycleAction,
  platform: ProviderPlatform = currentPlatform(),
): string => {
  const entry = PROVIDER_LIFECYCLE_COMMANDS[providerId];
  if (entry === undefined) {
    throw new Error(`no lifecycle commands for provider: ${providerId}`);
  }
  if (action === 'install') {
    return entry.install[platform];
  }
  if (action === 'update') {
    return (entry.update ?? entry.install)[platform];
  }
  const command = entry[action];
  if (command === undefined) {
    throw new Error(`no ${action} command for provider: ${providerId}`);
  }
  return command;
};

export const invokeProviderLifecycleRun = async (args: {
  providerId: ProviderId;
  action: ProviderLifecycleAction;
  runId: string;
  cols: number;
  rows: number;
  env?: Readonly<Record<string, string>>;
}): Promise<string | null> => {
  await lifecycleOutputBuffer.start({ runId: args.runId });
  const command = await invokeCommand<unknown>('provider_lifecycle_run', args);
  return typeof command === 'string' && command !== '' ? command : null;
};

export const invokeProviderLifecycleWrite = (runId: string, data: string): Promise<void> => {
  return invokeCommand<void>('provider_lifecycle_write', { runId, data });
};

export const invokeProviderLifecycleResize = (
  runId: string,
  cols: number,
  rows: number,
): Promise<void> => {
  return invokeCommand<void>('provider_lifecycle_resize', { runId, cols, rows });
};

export const invokeProviderLifecycleCancel = (runId: string): Promise<void> => {
  return invokeCommand<void>('provider_lifecycle_cancel', { runId });
};

export const listenLifecycleOutput = async (
  handler: (payload: LifecycleOutputPayload) => void,
): Promise<UnlistenFn> => {
  await lifecycleOutputBuffer.register();
  return lifecycleOutputBuffer.listenAll({ onOutput: handler });
};

export const listenLifecycleExit = async (
  handler: (payload: LifecycleExitPayload) => void,
): Promise<UnlistenFn> => {
  await lifecycleOutputBuffer.register();
  return lifecycleOutputBuffer.listenAll({ onExit: handler });
};
