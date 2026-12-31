import type { ProjectId } from '@goodboy/types';
import { folderPlaceCopy } from '../../../../shared/copy/folderPlaceCopy';
import type { AppState } from '../../../../store/types';

type Params = Readonly<{
  state: Pick<AppState, 'projects' | 'folderPresence'>;
  message: string | null;
}>;

export const goneProjectIdOf = ({ state, message }: Params): ProjectId | null => {
  if (message === null) {
    return null;
  }
  const named = state.projects.filter(
    ({ kind, name }) =>
      kind === 'folder' && message.trim() === folderPlaceCopy.folderGone({ name }),
  );
  const [first, ...others] = named;
  if (first === undefined || others.length === 0) {
    return first?.id ?? null;
  }
  const missing = named.filter(({ id }) => state.folderPresence[id] === 'missing');
  return missing.length === 1 ? (missing[0]?.id ?? null) : null;
};
