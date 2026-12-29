import type { Update } from '@tauri-apps/plugin-updater';
import { prepareRestart } from './prepareRestart';
import { relaunchPrepared } from './relaunchPrepared';

type RefusedParams = {
  readonly error: unknown;
};

type Params = {
  readonly update: Pick<Update, 'install'>;
  readonly onRefused: (params: RefusedParams) => Promise<void>;
};

export const installAndEnd = async ({ update, onRefused }: Params): Promise<void> => {
  await prepareRestart({ reason: 'update' });
  try {
    await update.install();
  } catch (error) {
    await onRefused({ error });
    await relaunchPrepared();
  }
};
