import type { RestartReason } from '../turn/planRestartResume';
import { prepareRestart } from './prepareRestart';
import { relaunchPrepared } from './relaunchPrepared';

type Params = {
  readonly reason: RestartReason;
};

export const relaunchWithResume = async ({ reason }: Params): Promise<void> => {
  await prepareRestart({ reason });
  await relaunchPrepared();
};
