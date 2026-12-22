import { formatError } from '@goodboy/ui';
import { invokeCommand } from '../../../../shared/lib/invokeCommand';

type Params = {
  readonly runId: string;
};

export const cancelVoiceRun = ({ runId }: Params): void => {
  void Promise.resolve(invokeCommand('summarize_cancel', { runId })).catch((error: unknown) =>
    console.warn(`voice coordinator cancel failed: ${formatError(error)}`),
  );
  void Promise.resolve(invokeCommand('voice_warm_cancel', { runId })).catch((error: unknown) =>
    console.warn(`voice warm cancel failed: ${formatError(error)}`),
  );
};
