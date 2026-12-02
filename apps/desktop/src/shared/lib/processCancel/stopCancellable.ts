import { invokeCommand } from '../invokeCommand';
import { CANCEL_TOKENS } from './cancelTokens';

const RESEND_INTERVAL_MS = 100;

type Params = {
  readonly key: string;
};

type WaitParams = {
  readonly ms: number;
};

const wait = ({ ms }: WaitParams): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

export const stopCancellable = async ({ key }: Params): Promise<boolean> => {
  const token = CANCEL_TOKENS.get(key);
  if (token === undefined) {
    return false;
  }
  token.isCancelled = true;
  let isHeard = await invokeCommand<boolean>('proc_cancel', { id: token.id });
  while (!isHeard && CANCEL_TOKENS.get(key) === token) {
    await wait({ ms: RESEND_INTERVAL_MS });
    if (CANCEL_TOKENS.get(key) !== token) {
      break;
    }
    isHeard = await invokeCommand<boolean>('proc_cancel', { id: token.id });
  }
  return true;
};
