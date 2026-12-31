import type { ProjectId } from '@goodboy/types';
import type { GetFn } from '../types';

type FolderLease = Readonly<{
  throwIfLost: () => void;
}>;

type FolderLeaseOutcome<T> =
  Readonly<{ kind: 'done'; value: T }> | Readonly<{ kind: 'busy'; writer: string | null }>;

type Params<T> = Readonly<{
  get: GetFn;
  projectId: ProjectId;
  holder: string;
  run: (lease: FolderLease) => Promise<T>;
}>;

export const withFolderLease = <T>({
  get,
  projectId,
  holder,
  run,
}: Params<T>): Promise<FolderLeaseOutcome<T>> =>
  Promise.reject(new Error('not built yet', { cause: { get, projectId, holder, run } }));
