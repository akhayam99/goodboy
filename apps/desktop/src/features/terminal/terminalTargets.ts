import type { SessionId, SessionProjectMount, Project } from '@goodboy/types';
import { projectById } from '../../store/slices/projects/projectIndex';

export type TerminalTarget =
  | {
      readonly key: string;
      readonly label: string;
      readonly kind: 'workspace';
      readonly group?: string;
      readonly path: string;
    }
  | {
      readonly key: string;
      readonly label: string;
      readonly kind: 'session';
      readonly sessionId: SessionId;
      readonly group?: string;
      readonly path: string;
    };

type TargetsParams = {
  readonly folder: string | null;
  readonly sessionId: SessionId | null;
  readonly mounts: ReadonlyArray<SessionProjectMount>;
  readonly projects: ReadonlyArray<Pick<Project, 'id' | 'name' | 'rootPath'>>;
  readonly selectedMountPath: string | null;
};

const WORKSPACE_FOLDER_LABEL = 'Workspace folder';
const MAIN_CHECKOUT_LABEL = 'Main checkout';

export const terminalTargets = ({
  folder,
  sessionId,
  mounts,
  projects,
  selectedMountPath,
}: TargetsParams): ReadonlyArray<TerminalTarget> => {
  const targets: TerminalTarget[] = [];
  if (folder !== null) {
    targets.push({
      key: 'workspace',
      label: WORKSPACE_FOLDER_LABEL,
      kind: 'workspace',
      path: folder,
    });
  }
  if (sessionId === null) {
    return targets;
  }
  const attached = mounts.filter((mount) => mount.isAttached && mount.diskState === 'present');
  for (const mount of attached) {
    const name = projectById(projects, mount.projectId)?.name ?? mount.mountName;
    targets.push({
      key: `mount:${mount.mountId}`,
      label: `${name} · ${mount.branch}`,
      kind: 'session',
      sessionId,
      path: mount.worktreePath,
    });
  }
  const selected =
    attached.find((mount) => mount.worktreePath === selectedMountPath) ?? attached[0] ?? null;
  const main = selected === null ? undefined : selected.repoRoot;
  if (main !== undefined && main !== '' && !attached.some((mount) => mount.worktreePath === main)) {
    targets.push({
      key: 'main',
      label: MAIN_CHECKOUT_LABEL,
      kind: 'session',
      sessionId,
      path: main,
    });
  }
  return targets;
};
