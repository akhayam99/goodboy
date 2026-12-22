import type { ProjectId, ProjectScript, SessionId, SessionProjectMount } from '@goodboy/types';
import {
  selectActiveMount,
  selectWritableMounts,
} from '../../../store/slices/project-mounts/selectors';
import { projectById } from '../../../store/slices/projects/projectIndex';
import type { AppStore } from '../../../store/store';

type Args = {
  readonly session: SessionId;
  readonly project?: ProjectId;
  readonly command: string;
};

type Params = {
  readonly state: AppStore;
  readonly args: Args;
};

type NameParams = {
  readonly text: string;
};

export type FoundTerminalRunTarget = {
  readonly isFound: true;
  readonly line: string;
  readonly folder: string;
  readonly projectName: string;
  readonly mount: SessionProjectMount;
  readonly saved: ProjectScript | null;
};

export type TerminalRunTarget =
  FoundTerminalRunTarget | { readonly isFound: false; readonly reason: string };

const CONTROL = /[\u0000-\u001f\u007f]/;

const foldOf = ({ text }: NameParams): string => text.toLowerCase().replace(/\s+/g, ' ').trim();

export const terminalRunTargetOf = ({ state, args }: Params): TerminalRunTarget => {
  const line = args.command.trim();
  if (line === '') {
    return { isFound: false, reason: 'Say the command to run.' };
  }
  if (CONTROL.test(line)) {
    return { isFound: false, reason: 'A command must be one line.' };
  }
  const mounts = selectWritableMounts({ state, sessionId: args.session });
  const mount =
    args.project === undefined
      ? selectActiveMount({ state, sessionId: args.session })
      : mounts.find((candidate) => candidate.projectId === args.project);
  if ((mount === null || mount === undefined) && args.project === undefined && mounts.length > 1) {
    return { isFound: false, reason: 'Say which project to run it in.' };
  }
  if (mount === null || mount === undefined) {
    return { isFound: false, reason: 'This session has no folder to run it in.' };
  }
  const project = projectById(state.projects, mount.projectId);
  const saved =
    Object.values(state.projectScripts)
      .flat()
      .find(
        (script) =>
          script.projectId === mount.projectId &&
          foldOf({ text: script.name }) === foldOf({ text: line }),
      ) ?? null;
  return {
    isFound: true,
    line,
    folder: mount.worktreePath,
    projectName: project?.name ?? 'the project',
    mount,
    saved,
  };
};
