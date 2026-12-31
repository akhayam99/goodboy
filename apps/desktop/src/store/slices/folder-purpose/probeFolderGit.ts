import type { FolderGitProbe, ProjectId } from '@goodboy/types';
import { getProjectValue, setProjectValue } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { folderGitProbe } from '../../../shared/lib/folderGit';
import { nowIso } from '../project-mounts/nowIso';
import { projectById } from '../projects/projectIndex';
import { parseFolderGitChoice } from './parseFolderGitChoice';
import { folderGitDecision } from './folderGitDecision';
import type { FolderGitChoice } from './state';
import { storeFolderGitChoice } from './storeFolderGitChoice';
import { storeFolderGitNotice } from './storeFolderGitNotice';
import type { FolderSignalsDeps, GetFn, ProbeFolderGitParams } from './types';

type ProbeRead = {
  readonly probe: FolderGitProbe;
  readonly choice: FolderGitChoice | null;
};

type ReadParams = {
  readonly path: string;
  readonly projectId: ProjectId;
};

const readProbe = async ({ path, projectId }: ReadParams): Promise<ProbeRead> => {
  const probe = await folderGitProbe({ path });
  const raw = await getProjectValue({ db: tauriDatabase, projectId, key: 'folder.git' });
  return { probe, choice: parseFolderGitChoice({ raw }) };
};

type StillThereParams = ReadParams & {
  readonly get: GetFn;
};

const isStillAt = ({ get, projectId, path }: StillThereParams): boolean =>
  projectById(get().projects, projectId)?.rootPath === path;

export const probeFolderGit = ({ set, get, latest }: FolderSignalsDeps) => {
  return async ({ projectId }: ProbeFolderGitParams): Promise<FolderGitProbe | null> => {
    const project = projectById(get().projects, projectId);
    if (project === undefined || project.disconnectedAt != null) {
      return null;
    }
    const path = project.rootPath;
    const box: { value: ProbeRead | null } = { value: null };
    const outcome = await latest.run({
      key: `git:${projectId}`,
      request: () => readProbe({ path, projectId }),
      apply: (value) => {
        if (!isStillAt({ get, projectId, path })) {
          return;
        }
        box.value = value;
        set((state) => ({ folderGit: { ...state.folderGit, [projectId]: value.probe } }));
        storeFolderGitChoice({ set, projectId, choice: value.choice });
      },
    });
    if (outcome === 'stale' || box.value === null) {
      return null;
    }
    const { probe, choice } = box.value;
    const kind = projectById(get().projects, projectId)?.kind ?? project.kind;
    const hasOwnGit = probe.state === 'tracked' || probe.state === 'empty';
    if (kind === 'folder' && hasOwnGit && choice === null) {
      await setProjectValue({
        db: tauriDatabase,
        projectId,
        key: 'folder.git',
        value: 'in-place',
      });
      if (projectById(get().projects, projectId)?.kind === 'folder') {
        storeFolderGitChoice({ set, projectId, choice: 'in-place' });
      }
      return probe;
    }
    const decision = folderGitDecision({
      kind,
      purpose: get().folderPurpose[projectId] ?? null,
      probe,
      choice,
      isWriting: false,
      hasNotice: get().folderGitNotice[projectId] !== undefined,
    });
    if (decision === 'ask-above' && probe.rootPath !== null) {
      storeFolderGitNotice({
        set,
        projectId,
        notice: { kind: 'above', foundAt: nowIso({}), rootPath: probe.rootPath },
      });
    }
    return probe;
  };
};
