import { useId, useMemo } from 'react';
import type { Project, SessionId } from '@goodboy/types';
import { Button, FieldError, TruncatedText } from '@goodboy/ui';
import { FolderGitNotice } from '../../../../shared/components/FolderGitNotice';
import { tildePath } from '../../../../shared/components/NewWorkspaceForm/tildePath';
import { folderPlaceCopy } from '../../../../shared/copy/folderPlaceCopy';
import { isSamePlace } from '../../../../shared/utils/nativePath/isSamePlace';
import { useAppStore } from '../../../../store';
import { turnChanges } from '../../../file-versions/turnChanges';
import { useChooseFolder } from '../../../workspace/chooseFolder';
import { FolderGitPanels, useFolderGitActions } from '../../../workspace/folderGitActions';
import { openLens } from '../../openLens';
import { FolderBranchName } from './FolderBranchName';
import { FolderCardMenu } from './FolderCardMenu';
import { folderCardCopyOf } from './folderCardCopyOf';

type Props = {
  readonly sessionId: SessionId;
  readonly folder: Project;
  readonly home: string | null;
};

export const FolderCardRow = ({ sessionId, folder, home }: Props) => {
  const purpose = useAppStore((state) => state.folderPurpose[folder.id] ?? null);
  const notice = useAppStore((state) => state.folderGitNotice[folder.id] ?? null);
  const turns = useAppStore((state) => state.sessionFolderTurns[sessionId]);
  const errorId = useId();
  const git = useFolderGitActions({ project: folder });
  const place = useChooseFolder({ projectId: folder.id });
  const counts = useMemo(
    () =>
      turns === undefined
        ? undefined
        : turnChanges({
            turns: turns.filter((turn) =>
              isSamePlace({ path: turn.folderPath, other: folder.rootPath }),
            ),
          }),
    [folder.rootPath, turns],
  );
  const copy = folderCardCopyOf({ purpose, counts });
  return (
    <section
      aria-label={`${folder.name}, where agents write`}
      className="flex min-w-0 flex-col gap-tight"
    >
      {notice === null ? null : <FolderGitNotice project={folder} notice={notice} />}
      <div className="flex min-h-10 min-w-0 flex-wrap items-center gap-default">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex min-w-0 items-center gap-tight">
            <TruncatedText className="min-w-0 text-ui text-foreground">{folder.name}</TruncatedText>
            {place.isMissing ? (
              <span className="shrink-0 text-meta text-danger">
                {folderPlaceCopy.folderMissing}
              </span>
            ) : (
              <FolderBranchName probe={git.probe} />
            )}
          </span>
          <TruncatedText
            tooltip={folder.rootPath}
            className="min-w-0 text-code text-muted-foreground"
          >
            {tildePath({ path: folder.rootPath, home })}
          </TruncatedText>
        </span>
        <span className="flex shrink-0 items-center gap-tight">
          {place.canUndo ? (
            <Button variant="ghost" size="sm" isBusy={place.isBusy} onClick={place.undo}>
              Undo move
            </Button>
          ) : null}
          {place.isMissing ? (
            <Button variant="secondary" size="sm" isBusy={place.isBusy} onClick={place.choose}>
              {folderPlaceCopy.chooseFolder}
            </Button>
          ) : (
            <>
              {copy.changes === null ? null : (
                <span className="text-meta tabular-nums text-muted-foreground">{copy.changes}</span>
              )}
              <Button
                variant="secondary"
                size="sm"
                onClick={() => openLens({ sessionId, lens: 'files' })}
              >
                Open in Changes
              </Button>
              <FolderCardMenu sessionId={sessionId} folder={folder} git={git} />
            </>
          )}
        </span>
      </div>
      <FieldError id={errorId} error={place.error} />
      {place.isMissing ? null : <FolderGitPanels project={folder} git={git} />}
      {copy.how === null || place.isMissing ? null : (
        <p className="text-meta text-muted-foreground">{copy.how}</p>
      )}
    </section>
  );
};
