export const WATCH_KINDS = [
  'checksPassed',
  'checksFailed',
  'prApproved',
  'prMerged',
  'sessionNeedsYou',
  'agentFinished',
] as const;

export type WatchKind = (typeof WATCH_KINDS)[number];

type Params = {
  readonly value: string;
};

export const watchKindOf = ({ value }: Params): WatchKind | null =>
  WATCH_KINDS.find((kind) => kind === value) ?? null;
