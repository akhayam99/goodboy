type Params = {
  readonly anchorKey: string;
  readonly askOpenedAtMs: number | null;
};

export const isSentBeforeAsk = ({ anchorKey, askOpenedAtMs }: Params): boolean =>
  askOpenedAtMs !== null && Date.parse(anchorKey) < askOpenedAtMs;
