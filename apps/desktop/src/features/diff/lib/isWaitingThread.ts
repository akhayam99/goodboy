import type { DiffThread } from '../components/DiffView/types';

type Params = {
  readonly thread: Pick<DiffThread, 'isResolved' | 'waiting'>;
};

export const isWaitingThread = ({ thread }: Params): boolean =>
  !thread.isResolved && (thread.waiting ?? null) !== null;
