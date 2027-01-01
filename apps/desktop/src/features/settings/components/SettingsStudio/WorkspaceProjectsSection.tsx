import { useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { ProjectId, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { isGitProject } from '../../../../shared/lib/isGitProject';
import { usePickFolder } from '../../../../shared/hooks/usePickFolder';
import { usePendingAction } from '../../../../shared/hooks/usePendingAction';
import { ProjectLinkList } from '../../../../shared/components/ProjectLinkList';
import { GoodboyIgnoreCard } from '../../../workspace/components/GoodboyIgnoreCard';
import { GoodboyIgnoreField } from './GoodboyIgnoreField';
import { SentryLinkedBadge } from '../../../integrations/sentry/SentryLinkedBadge';
import { Button, Notice } from '@goodboy/ui';
import { useProjectGitStatuses } from '../../../workspace/hooks/useProjectGitStatuses';
import { LocateMovedProjects } from '../../../workspace/components/LocateMovedProjects';
import { ProjectScriptsField } from '../../../scripts';
import { NewWorktreesField } from '../../../worktree/NewWorktreesField';
import { WorkspaceTerminalFolderRow } from './WorkspaceTerminalFolderRow';
import { PlainFolderOptions } from './PlainFolderOptions';
import { FolderGitCard } from '../../../workspace/folderGitCard';
import {
  RepoGitDetail,
  RepoStateAction,
  RepoStateMark,
  RepoStateNote,
  RepoStatusLine,
  useRepoStatus,
} from '../../../workspace/repoStatusSurfaces';
import { useFolderGitOpening } from '../../../workspace/folderGitOpening';

const LOCATE_KEY = 'locate-moved-folders';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly isTrackWithGit?: boolean;
  readonly isFolderOptions?: boolean;
  readonly isAddProject?: boolean;
  readonly focusedProjectId?: ProjectId | null;
};

export const WorkspaceProjectsSection = ({
  workspaceId,
  isTrackWithGit = false,
  isFolderOptions = false,
  isAddProject = false,
  focusedProjectId = null,
}: Props) => {
  const hasProjects = useAppStore((state) =>
    state.projects.some((project) => project.workspaceId === workspaceId),
  );
  const hasSentry = useAppStore((state) =>
    (state.workspaceIntegrations[workspaceId] ?? []).some(
      (binding) => binding.provider === 'sentry',
    ),
  );
  const gitIds = useAppStore(
    useShallow((state) =>
      state.projects
        .filter((project) => isGitProject({ project, probe: state.folderGit[project.id] }))
        .map((project) => project.id),
    ),
  );
  const { openId, noticeIds } = useFolderGitOpening({
    workspaceId,
    isOpeningFirst: isTrackWithGit || isFolderOptions,
  });
  const loadProjectSentryLinks = useAppStore((state) => state.loadProjectSentryLinks);
  const statuses = useProjectGitStatuses({ workspaceId });
  const repoStatus = useRepoStatus({ workspaceId });
  const missing = statuses.filter((entry) => entry.status?.state === 'missing');
  const phase = useAppStore((state) => state.projectRelocationPhase);
  const owner = useAppStore((state) => state.projectRelocationWorkspaceId);
  const findMovedProjects = useAppStore((state) => state.findMovedProjects);
  const pickFolder = usePickFolder();
  const { pendingKeys, run } = usePendingAction({ workspaceId });
  const isChoosing = pendingKeys.has(LOCATE_KEY);
  const chooseFolder = (): void => {
    void run({
      key: LOCATE_KEY,
      failureTitle: "Couldn't look for the moved folders",
      task: async () => {
        const picked = await pickFolder();
        if (picked === null) {
          return;
        }
        await findMovedProjects({ workspaceId, parent: picked });
      },
    });
  };
  const isRelocationOpen = owner === workspaceId && phase !== 'idle';

  useEffect(() => {
    if (!hasSentry) {
      return;
    }
    void loadProjectSentryLinks({ workspaceId }).catch(() => undefined);
  }, [hasSentry, loadProjectSentryLinks, workspaceId]);

  return (
    <section aria-label="Workspace folders" className="flex flex-col gap-2">
      {!isRelocationOpen && missing.length > 0 && (
        <Notice
          tone="warning"
          placement="inline"
          title={`${missing.length} ${missing.length === 1 ? 'folder is' : 'folders are'} not where ${missing.length === 1 ? 'it was' : 'they were'} left.`}
          body={`${missing.map((entry) => entry.project.name).join(', ')}: sessions pause until you locate ${missing.length === 1 ? 'it' : 'them'}. Nothing was deleted.`}
          actions={
            <Button variant="secondary" size="sm" isBusy={isChoosing} onClick={chooseFolder}>
              Locate folders
            </Button>
          }
        />
      )}
      <LocateMovedProjects
        workspaceId={workspaceId}
        isChoosing={isChoosing}
        onChoose={chooseFolder}
      />
      <GoodboyIgnoreCard workspaceId={workspaceId} />
      {hasProjects ? <WorkspaceTerminalFolderRow workspaceId={workspaceId} /> : null}
      <ProjectLinkList
        workspaceId={workspaceId}
        emptyHint="No projects yet"
        isInitiallyAdding={isAddProject}
        heading={() => <h2 className="text-heading text-foreground">Projects</h2>}
        focusedProjectId={focusedProjectId}
        statusLine={<RepoStatusLine status={repoStatus} />}
        rankOf={({ project }) => repoStatus.rows.get(project.id)?.rank ?? null}
        rowState={({ project }) => {
          const row = repoStatus.rows.get(project.id);
          return row === undefined || row.rank === null
            ? null
            : {
                mark: <RepoStateMark facts={row.facts} />,
                action: (
                  <RepoStateAction
                    name={project.name}
                    row={row}
                    isChecking={repoStatus.isChecking}
                    onPull={() => void repoStatus.pull({ projectIds: [project.id] })}
                    onRetry={repoStatus.recheck}
                  />
                ),
                note:
                  row.facts.note === null ? null : (
                    <RepoStateNote project={project} facts={row.facts} />
                  ),
              };
        }}
        isRowInitiallyOpen={({ project }) =>
          project.id === openId || project.id === focusedProjectId || noticeIds.includes(project.id)
        }
        editorExtra={({ project }) =>
          gitIds.includes(project.id) ? <GoodboyIgnoreField project={project} /> : null
        }
        rowBadge={({ project }) => <SentryLinkedBadge project={project} />}
        editorScripts={({ project }) => (
          <>
            {project.kind === 'folder' ? (
              <PlainFolderOptions
                folder={project}
                isGitInitiallyOpen={isTrackWithGit && project.id === openId}
              />
            ) : (
              <>
                <RepoGitDetail
                  project={project}
                  row={repoStatus.rows.get(project.id)}
                  status={statuses.find((entry) => entry.project.id === project.id)?.status ?? null}
                />
                <FolderGitCard projectId={project.id} isInitiallyOpen={false} />
              </>
            )}
            <ProjectScriptsField project={project} />
            {project.kind === 'repo' ? <NewWorktreesField project={project} /> : null}
          </>
        )}
      />
    </section>
  );
};
