import { invokeCommand } from '../invokeCommand';
import { CANCEL_TOKENS } from './cancelTokens';

type Params = {
  readonly key: string;
};

export const stopCancellable = async ({ key }: Params): Promise<boolean> => {
  const token = CANCEL_TOKENS.get(key);
  if (token === undefined) {
    return false;
  }
  token.isCancelled = true;
  await invokeCommand<boolean>('proc_cancel', { id: token.id });
  return true;
};
