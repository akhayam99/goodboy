export type CancelToken = {
  readonly id: string;
  isCancelled: boolean;
};

export const CANCEL_TOKENS = new Map<string, CancelToken>();
