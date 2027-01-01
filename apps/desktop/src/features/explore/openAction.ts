import type { DetectedEditor } from '../../shared/lib/editor';
import { DEFAULT_APP_ACTION } from './defaultAppAction';
import { defaultOpenActionOf } from './defaultOpenActionOf';
import { editorOpenActionOf } from './editorOpenActionOf';
import type { ExploreFileKind } from './fileKindOf';

type Params = {
  readonly projectKind: 'repo' | 'folder';
  readonly hasGit: boolean;
  readonly name: string;
  readonly isDir: boolean;
  readonly fileKind: ExploreFileKind;
  readonly editor: DetectedEditor | null;
};

export type ExploreOpenAction = {
  readonly label: string;
  readonly tooltip: string;
  readonly editor: DetectedEditor | null;
  readonly isShownInFolder: boolean;
};

export const openActionOf = ({
  projectKind,
  hasGit,
  name,
  isDir,
  fileKind,
  editor,
}: Params): ExploreOpenAction => {
  if (projectKind === 'repo' && hasGit && fileKind === 'text' && editor !== null) {
    return editorOpenActionOf({ editor });
  }
  return isDir ? DEFAULT_APP_ACTION : defaultOpenActionOf({ name, editor });
};
