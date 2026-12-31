import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { OPEN_FAILED } from '../../../store/slices/notifications/errorRecovery';
import { exploreOpen } from '../../explore/explore';
import { fileLinkRelPath } from '../../explore/fileLinkRelPath';
import { openFileLink } from '../../explore/openFileLink';
import type { AnswerFile } from './answerFilesOf';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly file: AnswerFile;
};

const openFile = async ({ file: { root, path, line } }: Pick<Params, 'file'>): Promise<void> => {
  const { detectedEditors, loadDetectedEditors } = useAppStore.getState();
  if (detectedEditors.length === 0) {
    await loadDetectedEditors();
  }
  const relPath = fileLinkRelPath({ root, baseDir: root, path });
  if (useAppStore.getState().detectedEditors.length === 0 && relPath !== null) {
    return exploreOpen({ sessionDir: root, relPath, reveal: true });
  }
  return openFileLink({
    sessionId: null,
    root,
    baseDir: root,
    link: { path, line, column: null },
  });
};

export const openAnswerFile = async ({ workspaceId, file }: Params): Promise<void> => {
  try {
    await openFile({ file });
  } catch (error) {
    await useAppStore.getState().reportError({
      title: `Couldn't open ${file.path}`,
      error,
      recovery: OPEN_FAILED,
      workspaceId,
    });
  }
};
