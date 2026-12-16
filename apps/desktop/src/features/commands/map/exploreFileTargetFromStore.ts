import type { ExploreFileActionTarget } from '../../actions/types';
import { exploreOpen } from '../../explore/explore';
import { exploreFileTargetOf } from '../../explore/exploreFileTarget';
import { fileKindOf } from '../../explore/fileKindOf';
import { openActionOf } from '../../explore/openAction';
import { resolveExploreEditor } from '../../explore/resolveExploreEditor';
import { resolveEditorBinary } from '../../../shared/lib/editorSettings';
import {
  selectActiveMount,
  selectWritableMounts,
} from '../../../store/slices/project-mounts/selectors';
import { projectById } from '../../../store/slices/projects/projectIndex';
import type { AppStore } from '../../../store/store';
import { exploreFilesOf } from './exploreFilesOf';

type Params = {
  readonly state: AppStore;
  readonly path: string;
};

export const exploreFileTargetFromStore = ({
  state,
  path,
}: Params): ExploreFileActionTarget | null => {
  const found = exploreFilesOf({ state }).find((candidate) => candidate.path === path);
  if (found === undefined) {
    return null;
  }
  const { sessionId, sessionDir, entry } = found;
  const mount =
    selectWritableMounts({ state, sessionId }).find(
      (candidate) => candidate.worktreePath === sessionDir,
    ) ?? selectActiveMount({ state, sessionId });
  const projectKind =
    mount === null ? 'folder' : (projectById(state.projects, mount.projectId)?.kind ?? 'repo');
  const editor = resolveExploreEditor({
    configured: resolveEditorBinary({ settings: state.settings }),
    detected: state.detectedEditors,
  });
  const openAction = openActionOf({
    projectKind,
    hasGit: mount !== null && mount.branch.trim() !== '',
    fileKind: entry.isDir ? 'text' : fileKindOf({ name: entry.name }),
    editor,
  });
  const canOpen = !entry.isDir || openAction.editor !== null;
  return exploreFileTargetOf({
    sessionId,
    sessionDir,
    entry,
    openAction: canOpen ? openAction : null,
    onAsk: null,
    onOpen: () =>
      exploreOpen({
        sessionDir,
        relPath: entry.relPath,
        reveal: false,
        editor: openAction.editor?.binary ?? null,
      }),
    onReveal: () => exploreOpen({ sessionDir, relPath: entry.relPath, reveal: true }),
  });
};
