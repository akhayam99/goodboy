import type { WorkspaceId } from '@goodboy/types';
import { summarizeStorage } from '../../../store/slices/storage/summarizeStorage';
import type {
  StorageFolder,
  StorageFolderTerminals,
  StorageRoot,
} from '../../../store/slices/storage/types';
import { filterFoldersByScope } from '../../storage/filterFoldersByScope';

type Params = {
  readonly folders: ReadonlyArray<StorageFolder>;
  readonly roots: ReadonlyArray<StorageRoot>;
  readonly workspaceId: WorkspaceId;
  readonly now: number;
  readonly suggestAfterDays: number;
  readonly terminals: StorageFolderTerminals;
};

export type SpaceFacts = Readonly<{
  totalBytes: number;
  freeableBytes: number;
  freeableCount: number;
  reviewBytes: number;
  reviewCount: number;
  unmeasuredCount: number;
}>;

export const spaceFactsOf = ({
  folders,
  roots,
  workspaceId,
  now,
  suggestAfterDays,
  terminals,
}: Params): SpaceFacts => {
  const mine = filterFoldersByScope({
    folders,
    roots,
    scope: { kind: 'workspace', id: workspaceId },
  });
  const summary = summarizeStorage({ folders: mine, now, suggestAfterDays, terminals });
  return {
    totalBytes:
      summary.inUse.bytes + summary.canGo.bytes + summary.reviewFirst.bytes + summary.kept.bytes,
    freeableBytes: summary.canGo.bytes,
    freeableCount: summary.canGo.count,
    reviewBytes: summary.reviewFirst.bytes,
    reviewCount: summary.reviewFirst.count,
    unmeasuredCount: mine.filter((folder) => folder.sizeBytes === null).length,
  };
};
