import { patchLineCountsOf } from './patchLineCounts';
import type { ResultChangedFile } from './result';

export const ATTRIBUTION_CLEAN = 'clean';
export const ATTRIBUTION_LIST_CAP = 50;

export type SnapshotEntry = Readonly<{
  path: string;
  hash: string;
}>;

export type MountSnapshot = Readonly<{
  head: string;
  entries: ReadonlyArray<SnapshotEntry>;
  isPartial: boolean;
}>;

export type AttributeChangesParams = Readonly<{
  baseline: MountSnapshot | null;
  result: MountSnapshot | null;
  isWriter: boolean;
  committedPaths?: ReadonlyArray<string> | null;
  patch?: string | null;
}>;

export type AttributedChanges = Readonly<{
  changedFiles: ReadonlyArray<ResultChangedFile>;
  hasReadOnlyViolation: boolean;
  isComplete: boolean;
  changedPaths: ReadonlyArray<string>;
}>;

type HashMapParams = {
  readonly snapshot: MountSnapshot;
};

const hashMapOf = ({ snapshot }: HashMapParams): ReadonlyMap<string, string> =>
  new Map(snapshot.entries.map((entry) => [entry.path, entry.hash]));

export const attributeChanges = ({
  baseline,
  result,
  isWriter,
  committedPaths = null,
  patch = null,
}: AttributeChangesParams): AttributedChanges => {
  if (baseline === null || result === null) {
    return { changedFiles: [], hasReadOnlyViolation: false, isComplete: false, changedPaths: [] };
  }
  const before = hashMapOf({ snapshot: baseline });
  const after = hashMapOf({ snapshot: result });
  const counts = patch === null ? null : patchLineCountsOf({ patch });
  const committed = new Set(isWriter ? (committedPaths ?? []) : []);
  const paths = [...new Set([...before.keys(), ...after.keys(), ...committed])].sort();
  const changed: ResultChangedFile[] = [];
  const preexisting: ResultChangedFile[] = [];
  for (const path of paths) {
    const was = before.get(path) ?? ATTRIBUTION_CLEAN;
    const now = after.get(path) ?? ATTRIBUTION_CLEAN;
    if (was !== now || committed.has(path)) {
      const count = counts?.get(path);
      changed.push({
        path,
        ownership: isWriter ? 'attempt' : 'unattributed',
        ...(count !== undefined &&
          !count.isBinary && { added: count.added, removed: count.removed }),
      });
      continue;
    }
    if (was !== ATTRIBUTION_CLEAN) {
      preexisting.push({ path, ownership: 'preexisting' });
    }
  }
  return {
    changedFiles: [
      ...changed.slice(0, ATTRIBUTION_LIST_CAP),
      ...preexisting.slice(0, ATTRIBUTION_LIST_CAP),
    ],
    hasReadOnlyViolation: !isWriter && changed.length > 0,
    changedPaths: changed.map((file) => file.path),
    isComplete:
      !baseline.isPartial &&
      !result.isPartial &&
      !(isWriter && committedPaths === null && baseline.head !== result.head),
  };
};
