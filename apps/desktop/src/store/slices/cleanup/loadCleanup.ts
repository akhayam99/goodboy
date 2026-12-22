import { listStorageSessionRefs, type StorageSessionRef } from '@goodboy/db';
import { brandId, type MountId, type SessionId } from '@goodboy/types';
import {
  scanCleanup,
  type CleanupCandidate,
  type CleanupScan,
} from '../../../features/storage/cleanup/cleanupWire';
import { tauriDatabase } from '../../../shared/lib/db';
import { formatAge } from '../../../shared/utils/time/formatAge';
import { settledMountIdsOf } from '../project-mounts/workRecord/settledMountIdsOf';
import { isMountInUse } from '../branch-cleanup/mountInUse';
import { leadHoldBlockOf } from '../storage/leadHoldBlockOf';
import { createLatestOnly } from '../../runtime/state-writes/latestOnly';
import type { SliceDeps } from '../../slice-types';
import type { CleanupFileItem } from './types';

const GOAL_LIMIT = 48;

type FileParams = {
  readonly candidate: CleanupCandidate;
  readonly refs: ReadonlyMap<string, StorageSessionRef>;
  readonly now: number;
};

const scratchSessionOf = ({ candidate }: Pick<FileParams, 'candidate'>): SessionId | null =>
  candidate.kind === 'scratch' ? brandId<SessionId>({ value: candidate.name }) : null;

type GoalParams = {
  readonly goal: string;
};

const shortGoal = ({ goal }: GoalParams): string =>
  goal.length > GOAL_LIMIT ? `${goal.slice(0, GOAL_LIMIT).trimEnd()}...` : goal;

const scratchItemOf = ({ candidate, refs, now }: FileParams): CleanupFileItem | null => {
  const ref = refs.get(candidate.name);
  const base = {
    id: candidate.id,
    group: 'scratch',
    bytes: candidate.bytes,
    paths: candidate.paths,
    sessionId: scratchSessionOf({ candidate }),
  } as const;
  if (ref === undefined || ref.deletedAt !== null) {
    return { ...base, label: 'Scratch of a deleted session', why: 'No session reads it' };
  }
  if (ref.archivedAt === null) {
    return null;
  }
  const age = formatAge({ from: ref.archivedAt, now });
  return {
    ...base,
    label: `Scratch of "${shortGoal({ goal: ref.goal })}"`,
    why: age === '' ? 'Its session is archived' : `Its session was archived ${age}`,
  };
};

const FILE_COPY = {
  'snapshot-older': {
    group: 'snapshots',
    label: 'Older copy before a migration',
    why: 'The newer copy is enough to roll back',
  },
  'snapshot-other-name': {
    group: 'snapshots',
    label: 'Copy of another database',
    why: 'Another database, not the rollback copy',
  },
  'dev-copy': {
    group: 'dev-copies',
    label: 'Dev database',
    why: 'A dev build made it and nothing uses it',
  },
  'browser-store': {
    group: 'browser-stores',
    label: 'Browser store',
    why: 'Left by a build that is not installed',
  },
} as const;

const fileItemOf = ({ candidate, refs, now }: FileParams): CleanupFileItem | null => {
  if (candidate.reason === 'scratch') {
    return scratchItemOf({ candidate, refs, now });
  }
  const copy = FILE_COPY[candidate.reason];
  const age = candidate.modifiedAt > 0 ? formatAge({ from: candidate.modifiedAt, now }) : '';
  return {
    id: candidate.id,
    group: copy.group,
    label: `${copy.label} ${candidate.name}`,
    why: age === '' ? copy.why : `${copy.why}, last used ${age}`,
    bytes: candidate.bytes,
    paths: candidate.paths,
    sessionId: null,
  };
};

type ScanRead = {
  readonly scan: CleanupScan;
  readonly refs: ReadonlyArray<StorageSessionRef>;
  readonly freeMerged: ReadonlyArray<MergedMount>;
};

type MergedMount = {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
};

type ReadParams = {
  readonly get: SliceDeps['get'];
};

const readFreeMerged = async ({ get }: ReadParams): Promise<ReadonlyArray<MergedMount>> => {
  const state = get();
  const merged = state.sessions.flatMap((session) =>
    settledMountIdsOf({ state, sessionId: session.id, isMergedOnly: true }).map((mountId) => ({
      sessionId: session.id,
      mountId,
    })),
  );
  const blocks = await Promise.all(
    merged.map((mount) => leadHoldBlockOf({ ...mount, isByHand: true })),
  );
  return merged.filter((_mount, index) => blocks[index] === null);
};

const readScan = async ({ get }: ReadParams): Promise<ScanRead> => {
  const scan = await scanCleanup();
  const scratchIds = scan.offered.flatMap((candidate) => {
    const id = scratchSessionOf({ candidate });
    return id === null ? [] : [id];
  });
  const refs = await listStorageSessionRefs({ db: tauriDatabase, sessionIds: scratchIds });
  const freeMerged = await readFreeMerged({ get });
  return { scan, refs, freeMerged };
};

const LOAD_KEY = 'cleanup';

export const loadCleanup = ({ set, get }: SliceDeps) => {
  const latest = createLatestOnly();
  return async (): Promise<void> => {
    try {
      await latest.run({
        key: LOAD_KEY,
        request: () => readScan({ get }),
        apply: ({ scan, refs, freeMerged }) => {
          const now = Date.now();
          const byId = new Map<string, StorageSessionRef>(refs.map((ref) => [ref.sessionId, ref]));
          const files = scan.offered.flatMap((candidate) => {
            const item = fileItemOf({ candidate, refs: byId, now });
            return item === null ? [] : [item];
          });
          const state = get();
          const mergedMountIds = freeMerged
            .filter(
              ({ sessionId, mountId }) =>
                !isMountInUse({ state, sessionId, mountId, isByHand: true }),
            )
            .map(({ mountId }) => mountId);
          set({
            cleanupFiles: files,
            cleanupKept: scan.kept,
            cleanupMergedMountIds: mergedMountIds,
            cleanupStatus: 'ready',
          });
        },
      });
    } catch (error) {
      set({ cleanupStatus: 'failed' });
      throw error;
    }
  };
};
