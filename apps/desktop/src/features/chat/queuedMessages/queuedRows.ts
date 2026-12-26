import type { QueuedRow } from './queuedRow';

type Failure = Readonly<{
  title: string;
  message: string;
}>;

export type QueuedRows = Readonly<{
  rows: ReadonlyArray<QueuedRow>;
  failure: Failure | null;
  onEdit: (id: string) => void;
  onRemove: (id: string) => void;
  onSendNow: (id: string) => void;
  onRetry: (id: string) => void;
  onRaiseLimit: (id: string) => void;
}>;
