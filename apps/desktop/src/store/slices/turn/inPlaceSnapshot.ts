import type { Project, ProviderRunId, SessionId } from '@goodboy/types';

export type InPlaceSnapshotParams = Readonly<{
  sessionId: SessionId;
  runId: ProviderRunId;
  folders: ReadonlyArray<Project>;
}>;

export type FirstCopyProgress = Readonly<{
  savedCount: number;
  totalCount: number;
}>;

type ProgressParams = Readonly<{ progress: FirstCopyProgress | null }>;

export type PrepareSnapshotParams = Readonly<{
  folder: Project;
  onProgress: (params: ProgressParams) => Promise<void>;
}>;

type InPlaceCapture = Readonly<{
  finalize: () => Promise<void>;
  discard: () => Promise<void>;
}>;

type InPlaceSnapshotPort = Readonly<{
  prepare?: (params: PrepareSnapshotParams) => Promise<void>;
  begin: (params: InPlaceSnapshotParams) => Promise<InPlaceCapture | null>;
}>;

type InstallParams = Readonly<{ port: InPlaceSnapshotPort }>;

const NO_SNAPSHOT: InPlaceSnapshotPort = { begin: async () => null };

const createInPlaceSnapshot = () => {
  let current: InPlaceSnapshotPort = NO_SNAPSHOT;
  const prepare = async ({ folder, onProgress }: PrepareSnapshotParams): Promise<void> => {
    await current.prepare?.({ folder, onProgress });
  };
  const begin = (params: InPlaceSnapshotParams): Promise<InPlaceCapture | null> =>
    current.begin(params);
  const install = ({ port }: InstallParams): void => {
    current = port;
  };
  const reset = (): void => {
    current = NO_SNAPSHOT;
  };
  return { prepare, begin, install, reset };
};

export const inPlaceSnapshot = createInPlaceSnapshot();
