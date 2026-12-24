import type { Project, ProjectId, WorkspaceId } from '@goodboy/types';
import { countNoun } from '../../../shared/utils/countNoun';
import { workspaceReposOf } from '../../../store/slices/repo-divergence/workspaceReposOf';
import type { AppStore } from '../../../store/store';
import { pullBaseSummary } from '../../workspace/pullBase/pullBaseSummary';
import type { ResolvedArgs } from '../resolvedArgs';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { SEEN_CHANGED } from './seenChanged';
import { seenTextOf } from './seenTextOf';

type Args = {
  readonly project?: ProjectId;
};

type Params = {
  readonly state: AppStore;
  readonly args: Args;
};

type UpdateTarget =
  | {
      readonly isReady: true;
      readonly workspaceId: WorkspaceId;
      readonly projects: ReadonlyArray<Project>;
    }
  | { readonly isReady: false; readonly reason: string };

type LineParams = {
  readonly line: string;
};

const NO_WORKSPACE = 'Open a workspace first.';

const updateTargetOf = ({ state, args }: Params): UpdateTarget => {
  const workspaceId = state.currentWorkspaceId;
  if (workspaceId === null) {
    return { isReady: false, reason: NO_WORKSPACE };
  }
  const repos = workspaceReposOf({ projects: state.projects, workspaceId });
  if (args.project === undefined) {
    return repos.length === 0
      ? { isReady: false, reason: 'This workspace has no repository to update.' }
      : { isReady: true, workspaceId, projects: repos };
  }
  const named = repos.find((project) => project.id === args.project);
  return named === undefined
    ? { isReady: false, reason: "That project isn't a repository of this workspace." }
    : { isReady: true, workspaceId, projects: [named] };
};

const seenKeyOf = ({ projects }: Pick<Extract<UpdateTarget, { isReady: true }>, 'projects'>) =>
  projects.map((project) => project.id).join(',');

const lineFactOf = ({ line }: LineParams) => {
  const at = line.indexOf(': ');
  return at < 0
    ? { label: line, value: '' }
    : { label: line.slice(0, at), value: line.slice(at + 2) };
};

export const PROJECT_UPDATE_MAIN: AnyVoiceCommand = commandFromStoreWrite<Args>({
  command: {
    id: 'project.updateMain',
    area: 'branches',
    page: 'anywhere',
    args: { project: { kind: 'project', isOptional: true } },
    effect: 'write',
    risk: 'act',
    undo: 'none',
    verb: 'Update',
    phrases: {
      it: [
        'aggiorna tutti i progetti a main',
        'aggiorna tutto',
        'fai pull di ledger-core',
        'porta tutti i progetti su main',
        'porta i progetti su main',
      ],
      en: [
        'update all my projects to main',
        'update all my projects',
        'pull main in ledger-core',
        'bring every project up to main',
        'bring all my projects to main',
      ],
    },
    pre: ({ args, state }) => {
      const target = updateTargetOf({ state, args });
      return target.isReady ? null : { reason: target.reason };
    },
    seen: ({ args, state }): ResolvedArgs => {
      const target = updateTargetOf({ state, args });
      return target.isReady
        ? { workspace: target.workspaceId, projects: seenKeyOf({ projects: target.projects }) }
        : {};
    },
    describe: ({ args, state }) => {
      const target = updateTargetOf({ state, args });
      if (!target.isReady) {
        return 'Update the main branch of the projects';
      }
      const [only] = target.projects;
      return args.project !== undefined && only !== undefined
        ? `Update ${only.baseBranch ?? 'the main branch'} of ${only.name} from its remote`
        : `Update the main branch of ${countNoun({ count: target.projects.length, one: 'project' })} of this workspace from their remotes`;
    },
    run: async ({ args, env, seen }) => {
      const state = env.getState();
      const target = updateTargetOf({ state, args });
      if (!target.isReady) {
        return { isOk: false, reason: target.reason };
      }
      if (
        seenTextOf({ seen, name: 'workspace' }) !== target.workspaceId ||
        seenTextOf({ seen, name: 'projects' }) !== seenKeyOf({ projects: target.projects })
      ) {
        return { isOk: false, reason: SEEN_CHANGED };
      }
      const outcomes = await state.pullRepoBases({
        workspaceId: target.workspaceId,
        projectIds: target.projects.map((project) => project.id),
      });
      if (outcomes.length === 0) {
        return { isOk: false, reason: 'Those projects are already being updated.' };
      }
      const summary = pullBaseSummary({ outcomes });
      if (!outcomes.some((outcome) => outcome.kind === 'updated')) {
        return { isOk: false, reason: `Nothing was updated. ${summary.lines.join('. ')}.` };
      }
      return {
        isOk: true,
        touched: outcomes.map((outcome) => ({ kind: 'project', id: outcome.projectId })),
        answer: {
          headline: summary.title,
          facts: summary.lines.map((line) => lineFactOf({ line })),
          target: null,
          items: [],
          asOf: Date.now(),
        },
      };
    },
  },
});
