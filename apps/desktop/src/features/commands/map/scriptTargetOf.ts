import type { Project, ProjectScript, SessionProjectMount } from '@goodboy/types';
import { selectWritableMounts } from '../../../store/slices/project-mounts/selectors';
import { projectById } from '../../../store/slices/projects/projectIndex';
import type { AppStore } from '../../../store/store';
import type { ScriptArgs } from './scriptArgs';

type Params = {
  readonly state: AppStore;
  readonly args: ScriptArgs;
};

type ScriptTarget =
  | {
      readonly isFound: true;
      readonly script: ProjectScript;
      readonly project: Project;
      readonly mount: SessionProjectMount;
    }
  | { readonly isFound: false; readonly reason: string };

export const scriptTargetOf = ({ state, args }: Params): ScriptTarget => {
  const script = Object.values(state.projectScripts)
    .flat()
    .find((candidate) => candidate.id === args.script);
  if (script === undefined) {
    return { isFound: false, reason: "That script isn't available." };
  }
  const project = projectById(state.projects, script.projectId);
  if (project === undefined) {
    return { isFound: false, reason: "That project isn't available." };
  }
  const mount = selectWritableMounts({ state, sessionId: args.session }).find(
    (candidate) => candidate.projectId === script.projectId,
  );
  if (mount === undefined) {
    return { isFound: false, reason: `This session has no folder for ${project.name}.` };
  }
  return { isFound: true, script, project, mount };
};
