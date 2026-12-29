import { invokeCommand } from '../../../shared/lib/invokeCommand';
import type { RestartReason } from '../turn/planRestartResume';
import { writeRestartReason } from '../turn/restartMarker';

type Params = {
  readonly reason: RestartReason;
};

export const prepareRestart = async ({ reason }: Params): Promise<void> => {
  await writeRestartReason({ reason }).catch(() => undefined);
  try {
    await invokeCommand<ReadonlyArray<string>>('restart_prepare');
  } catch (error) {
    await invokeCommand('restart_abort').catch(() => undefined);
    throw error;
  }
};
