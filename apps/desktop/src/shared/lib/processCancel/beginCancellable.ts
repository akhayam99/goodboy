import { CANCEL_TOKENS, type CancelToken } from './cancelTokens';

type Params = {
  readonly key: string;
};

type Cancellable = {
  readonly end: () => void;
};

export const beginCancellable = ({ key }: Params): Cancellable => {
  const token: CancelToken = { id: crypto.randomUUID(), isCancelled: false };
  CANCEL_TOKENS.set(key, token);
  return {
    end: () => {
      if (CANCEL_TOKENS.get(key) === token) {
        CANCEL_TOKENS.delete(key);
      }
    },
  };
};
