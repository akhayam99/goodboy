import { formatError } from '@goodboy/ui';
import { invokeCommand } from '../../../shared/lib/invokeCommand';

type Params = { readonly runId: string | null };

export const cancelThreadRead = async ({ runId }: Params): Promise<void> => {
  if (runId === null) {
    return;
  }
  try {
    await invokeCommand('summarize_cancel', { runId });
  } catch (error) {
    console.warn(`thread read cancel failed: ${formatError(error)}`);
  }
};
