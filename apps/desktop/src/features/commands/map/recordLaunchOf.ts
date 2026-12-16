import type { Project, ProjectId } from '@goodboy/types';
import { projectById } from '../../../store/slices/projects/projectIndex';
import type { AppStore } from '../../../store/store';
import { indexedRecordOf } from '../../inbox/indexedRecordOf';
import { launchSpecFor, type LaunchSpec } from '../../inbox/launchSpecFor';
import type { IndexedRecord } from '../../inbox/indexedRecordOf';
import type { Blocked } from '../blocked';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { launchNewSession, type LaunchPorts } from './launchNewSession';

type LaunchArgs = {
  readonly record: string;
  readonly project?: ProjectId;
};

type Params = {
  readonly ports: LaunchPorts;
};

type ReadParams = {
  readonly state: AppStore;
  readonly args: LaunchArgs;
};

type Launchable = {
  readonly indexed: IndexedRecord;
  readonly spec: LaunchSpec;
  readonly project: Project;
};

const GONE = "That issue isn't available.";

const launchableOf = ({ state, args }: ReadParams): Launchable | Blocked => {
  const indexed = indexedRecordOf({ state, recordKey: args.record });
  const spec = indexed === null ? null : launchSpecFor({ record: indexed.record });
  if (indexed === null || spec === null) {
    return { reason: GONE };
  }
  if (spec.linkedSessionId !== null) {
    return { reason: `${indexed.record.identifier} already has a session. Open it instead.` };
  }
  const projectId = args.project ?? indexed.record.projectIds?.[0] ?? null;
  const project = projectId === null ? undefined : projectById(state.projects, projectId);
  if (project === undefined || project.workspaceId !== indexed.workspaceId) {
    return { reason: `Say which project to start ${indexed.record.identifier} on.` };
  }
  return { indexed, spec, project };
};

export const recordLaunchOf = ({ ports }: Params): AnyVoiceCommand =>
  commandFromStoreWrite<LaunchArgs>({
    command: {
      id: 'record.launch',
      area: 'tasks',
      page: 'anywhere',
      args: { record: { kind: 'record' }, project: { kind: 'project', isOptional: true } },
      effect: 'spend',
      risk: 'confirm',
      undo: 'none',
      verb: 'Start',
      phrases: {
        it: ['lavora su LIN-142', 'avvia una sessione dalla issue del webhook'],
        en: ['work on LIN-142', 'start a session from the webhook issue'],
      },
      pre: ({ args, state }) => {
        const found = launchableOf({ state, args });
        return 'reason' in found ? found : null;
      },
      describe: ({ args, state }) => {
        const found = launchableOf({ state, args });
        return 'reason' in found
          ? 'Start a session from the issue'
          : `Start the Lead on ${found.project.name} from ${found.indexed.record.identifier}: ${found.indexed.record.title}`;
      },
      run: async ({ args, env }) => {
        const state = env.getState();
        const found = launchableOf({ state, args });
        if ('reason' in found) {
          return { isOk: false, reason: found.reason };
        }
        return launchNewSession({
          state,
          ports,
          workspaceId: found.project.workspaceId,
          projectId: found.project.id,
          goal: found.spec.goalSeed,
          preset: null,
          externalTask: found.spec.externalTask,
        });
      },
    },
  });
