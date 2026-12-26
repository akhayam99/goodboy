import type { RequestVerdict } from './requestVerdictOf';

export type LostHost = {
  readonly isRetrying: boolean;
  readonly onRetry: () => void;
};

type Params = LostHost & {
  readonly verdict: Pick<RequestVerdict, 'kind'> | null;
};

export const lostHostOf = ({ verdict, isRetrying, onRetry }: Params): LostHost | null =>
  verdict?.kind === 'unread' || verdict?.kind === 'commentsUnread' ? { isRetrying, onRetry } : null;
