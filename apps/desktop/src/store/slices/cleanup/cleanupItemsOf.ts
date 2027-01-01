import { formatAge } from '../../../shared/utils/time/formatAge';
import { processesInWorktree } from '../mount-cleanup/cleanupPolicy';
import {
  storageFolderBucket,
  storageFolderLastChange,
  wasProjectFolder,
} from '../storage/classifyStorageFolder';
import type { StorageFolder, StorageFolderTerminals, StorageRoot } from '../storage/types';
import type { CleanupFileItem, CleanupGroup, CleanupItem } from './types';
import { baseNameOf } from '../../../shared/utils/nativePath/baseNameOf';

export const CLEANUP_GROUP_ORDER: ReadonlyArray<CleanupGroup> = [
  'worktrees',
  'scratch',
  'snapshots',
  'dev-copies',
  'browser-stores',
];

type Params = {
  readonly folders: ReadonlyArray<StorageFolder>;
  readonly roots: ReadonlyArray<StorageRoot>;
  readonly files: ReadonlyArray<CleanupFileItem>;
  readonly mergedMountIds: ReadonlyArray<string>;
  readonly terminals: StorageFolderTerminals;
  readonly snapshot: Parameters<typeof processesInWorktree>[0]['snapshot'];
  readonly now: number;
};

type FolderParams = Pick<Params, 'terminals' | 'snapshot' | 'now' | 'mergedMountIds'> & {
  readonly folder: StorageFolder;
};

type LabelParams = {
  readonly folder: StorageFolder;
  readonly roots: ReadonlyArray<StorageRoot>;
};

type IdParams = {
  readonly path: string;
};

export const cleanupWorktreeId = ({ path }: IdParams): string => `worktree:${path}`;

const whyOfFolder = ({
  folder,
  terminals,
  snapshot,
  now,
  mergedMountIds,
}: FolderParams): string | null => {
  const facts = folder.facts;
  if (folder.branch === '' || facts === null || wasProjectFolder({ folder })) {
    return null;
  }
  if (facts.verdict !== 'safe' || facts.localOnlyCommits !== 0) {
    return null;
  }
  if (storageFolderBucket({ folder, now }) === 'kept' || terminals.has(folder.path)) {
    return null;
  }
  if (processesInWorktree({ snapshot, worktreePath: folder.path }).length > 0) {
    return null;
  }
  if (folder.origin === 'in-use') {
    const isMerged = folder.mountId !== null && mergedMountIds.includes(folder.mountId);
    return isMerged ? 'Its pull request is merged' : null;
  }
  if (folder.origin === 'ledger') {
    return folder.why === 'deleted-session' ? 'Its session was deleted' : 'No session uses it';
  }
  const lastChange = storageFolderLastChange({ folder });
  const age = lastChange === null ? '' : formatAge({ from: lastChange, now });
  return age === '' ? 'Its session is archived' : `Its session is archived, last change ${age}`;
};

const labelOfFolder = ({ folder, roots }: LabelParams): string => {
  const root = roots.find((candidate) => candidate.repoRoot === folder.repoRoot);
  const project = root?.projectName ?? baseNameOf({ path: folder.repoRoot });
  return project === '' ? folder.branch : `${project} · ${folder.branch}`;
};

export const cleanupItemsOf = ({
  folders,
  roots,
  files,
  mergedMountIds,
  terminals,
  snapshot,
  now,
}: Params): ReadonlyArray<CleanupItem> => {
  const worktrees = folders.flatMap((folder): ReadonlyArray<CleanupItem> => {
    const why = whyOfFolder({ folder, terminals, snapshot, now, mergedMountIds });
    if (why === null) {
      return [];
    }
    return [
      {
        id: cleanupWorktreeId({ path: folder.path }),
        group: 'worktrees',
        label: labelOfFolder({ folder, roots }),
        why,
        bytes: folder.sizeBytes,
      },
    ];
  });
  const all: ReadonlyArray<CleanupItem> = [
    ...worktrees,
    ...files.map(({ id, group, label, why, bytes }) => ({ id, group, label, why, bytes })),
  ];
  return CLEANUP_GROUP_ORDER.flatMap((group) =>
    all
      .filter((item) => item.group === group)
      .sort((left, right) => (right.bytes ?? 0) - (left.bytes ?? 0)),
  );
};
