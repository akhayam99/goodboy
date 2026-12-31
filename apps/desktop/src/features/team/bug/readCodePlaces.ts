import type { ProjectId, WorkspaceId } from '@goodboy/types';
import { invokeCommand } from '../../../shared/lib/invokeCommand';
import type { LineChange, NamedPlace } from './bugLookTypes';

type AskedPlace = NamedPlace & { readonly projectId: ProjectId };

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly places: ReadonlyArray<AskedPlace>;
  readonly isChangeRead: boolean;
};

type CodePlaceRead = {
  readonly isThere: boolean;
  readonly change: LineChange | null;
  readonly branch: string | null;
};

const MAX_AT_ONCE = 20;

export const readCodePlaces = async ({
  workspaceId,
  places,
  isChangeRead,
}: Params): Promise<ReadonlyArray<CodePlaceRead>> => {
  const reads: Array<CodePlaceRead> = [];
  for (let from = 0; from < places.length; from += MAX_AT_ONCE) {
    const read = await invokeCommand<ReadonlyArray<CodePlaceRead>>('code_lines_read', {
      workspaceId,
      places: places.slice(from, from + MAX_AT_ONCE),
      isChangeRead,
    });
    reads.push(...read);
  }
  return reads;
};
