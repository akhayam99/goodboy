import { formatError } from '@goodboy/ui';
import { invokeCommand } from '../../../../shared/lib/invokeCommand';

type Params = {
  readonly processId: string;
};

export const closeWarmProcess = ({ processId }: Params): void => {
  void Promise.resolve(invokeCommand('voice_warm_close', { processId })).catch((error: unknown) =>
    console.warn(`voice warm close failed: ${formatError(error)}`),
  );
};
