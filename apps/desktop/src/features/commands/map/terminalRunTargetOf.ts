import type {
  ProjectId,
  ProjectScript,
  SessionId,
  SessionProjectMount,
  WorkspaceId,
} from '@goodboy/types';
import type { TerminalTab } from '../../../shared/types/terminal';
import {
  selectActiveMount,
  selectWritableMounts,
} from '../../../store/slices/project-mounts/selectors';
import { projectById } from '../../../store/slices/projects/projectIndex';
import type { AppStore } from '../../../store/store';
import { terminalFacts } from '../../terminal/terminalFacts';
import { terminalPlaceOf } from '../../terminal/terminalPlaceOf';
import { terminalWaitOf } from '../../terminal/terminalWaitOf';
import type { FrontTerminal } from '../../terminal/frontTerminalOf';

type Args = {
  readonly session?: SessionId;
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

type RunPlace =
  | { readonly kind: 'tab'; readonly tab: TerminalTab; readonly label: string }
  | { readonly kind: 'session'; readonly sessionId: SessionId }
  | { readonly kind: 'workspace'; readonly workspaceId: WorkspaceId };

export type FoundTerminalRunTarget = {
  readonly isFound: true;
  readonly line: string;
  readonly folder: string | null;
  readonly projectName: string;
  readonly mount: SessionProjectMount | null;
  readonly saved: ProjectScript | null;
  readonly place: RunPlace;
  readonly placeKey: string;
};

export type TerminalRunTarget =
  FoundTerminalRunTarget | { readonly isFound: false; readonly reason: string };

type SessionParams = {
  readonly state: AppStore;
  readonly line: string;
  readonly sessionId: SessionId;
  readonly projectId: ProjectId | undefined;
};

type FrontParams = {
  readonly state: AppStore;
  readonly line: string;
  readonly front: FrontTerminal;
};

const CONTROL = /[\u0000-\u001f\u007f]/;
const SAY_PROJECT = 'Say which project to run it in.';

const foldOf = ({ text }: NameParams): string => text.toLowerCase().replace(/\s+/g, ' ').trim();

const sessionTargetOf = ({
  state,
  line,
  sessionId,
  projectId,
}: SessionParams): TerminalRunTarget => {
  const mounts = selectWritableMounts({ state, sessionId });
  const mount =
    projectId === undefined
      ? selectActiveMount({ state, sessionId })
      : mounts.find((candidate) => candidate.projectId === projectId);
  if ((mount === null || mount === undefined) && projectId === undefined && mounts.length > 1) {
    return { isFound: false, reason: SAY_PROJECT };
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
    place: { kind: 'session', sessionId },
    placeKey: `session:${sessionId}`,
  };
};

const frontTargetOf = ({ state, line, front }: FrontParams): TerminalRunTarget => {
  const { tab, worktree } = front;
  const folder = worktree.path ?? tab.cwd;
  const base: Omit<FoundTerminalRunTarget, 'place' | 'placeKey'> = {
    isFound: true,
    line,
    folder,
    projectName: worktree.projectName,
    mount: null,
    saved: null,
  };
  const wait = terminalWaitOf({ tab, fact: terminalFacts.of({ terminalId: tab.id }) });
  if (wait.state === 'atPrompt') {
    return {
      ...base,
      place: { kind: 'tab', tab, label: state.terminalNames[tab.id] ?? tab.title },
      placeKey: `tab:${tab.id}`,
    };
  }
  if (folder === null) {
    return { isFound: false, reason: SAY_PROJECT };
  }
  if (tab.owner.kind === 'session') {
    return {
      ...base,
      place: { kind: 'session', sessionId: tab.owner.sessionId },
      placeKey: `session:${tab.owner.sessionId}`,
    };
  }
  return {
    ...base,
    place: { kind: 'workspace', workspaceId: tab.owner.workspaceId },
    placeKey: `workspace:${tab.owner.workspaceId}`,
  };
};

export const terminalRunTargetOf = ({ state, args }: Params): TerminalRunTarget => {
  const line = args.command.trim();
  if (line === '') {
    return { isFound: false, reason: 'Say the command to run.' };
  }
  if (CONTROL.test(line)) {
    return { isFound: false, reason: 'A command must be one line.' };
  }
  const { project: projectId, session: sessionId } = args;
  if (projectId !== undefined) {
    const isMounted =
      sessionId !== undefined &&
      selectWritableMounts({ state, sessionId }).some(
        (candidate) => candidate.projectId === projectId,
      );
    if (sessionId !== undefined && isMounted) {
      return sessionTargetOf({ state, line, sessionId, projectId });
    }
    const project = projectById(state.projects, projectId);
    if (project === undefined) {
      return { isFound: false, reason: 'That project is no longer in the workspace.' };
    }
    return {
      isFound: true,
      line,
      folder: project.rootPath,
      projectName: project.name,
      mount: null,
      saved: null,
      place: { kind: 'workspace', workspaceId: project.workspaceId },
      placeKey: `workspace:${project.workspaceId}`,
    };
  }
  const place = terminalPlaceOf({ state, sessionId });
  if (place.kind === 'front') {
    return frontTargetOf({ state, line, front: place.front });
  }
  if (place.kind === 'session') {
    return sessionTargetOf({ state, line, sessionId: place.sessionId, projectId: undefined });
  }
  return { isFound: false, reason: SAY_PROJECT };
};
