import { PULL_REQUEST_WATCH_KINDS } from './pullRequestWatchKind';

export const WATCH_KINDS = [
  ...PULL_REQUEST_WATCH_KINDS,
  'sessionNeedsYou',
  'agentFinished',
] as const;

export type WatchKind = (typeof WATCH_KINDS)[number];

type Params = {
  readonly value: string;
};

export const watchKindOf = ({ value }: Params): WatchKind | null =>
  WATCH_KINDS.find((kind) => kind === value) ?? null;
