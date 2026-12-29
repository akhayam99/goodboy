import type { Project, ProjectId } from '@goodboy/types';
import { maskKnownSecrets } from '../../../shared/utils/maskKnownSecrets';
import { projectById } from '../../../store/slices/projects/projectIndex';
import type { AppStore } from '../../../store/store';
import { indexedRecordOf } from '../../inbox/indexedRecordOf';
import { launchSpecFor, type LaunchSpec } from '../../inbox/launchSpecFor';
import type { IndexedRecord } from '../../inbox/indexedRecordOf';
import { recordSessionId } from '../../inbox/recordSessionId';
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
  readonly project: Project | null;
};

type TextParams = {
  readonly found: Launchable;
};

const GONE = "That issue isn't available.";

const NO_PROJECT = "That project isn't available.";

const launchableOf = ({ state, args }: ReadParams): Launchable | Blocked => {
  const indexed = indexedRecordOf({ state, recordKey: args.record });
  const spec = indexed === null ? null : launchSpecFor({ record: indexed.record });
  if (indexed === null || spec === null) {
    return { reason: GONE };
  }
  if (spec.linkedSessionId !== null) {
    return { reason: `${indexed.record.identifier} already has a session.` };
  }
  if (args.project === undefined) {
    const ownId = indexed.record.projectIds?.[0];
    const own = ownId === undefined ? undefined : projectById(state.projects, ownId);
    const project = own !== undefined && own.workspaceId === indexed.workspaceId ? own : null;
    return { indexed, spec, project };
  }
  const said = projectById(state.projects, args.project);
  if (said === undefined) {
    return { reason: NO_PROJECT };
  }
  if (said.workspaceId !== indexed.workspaceId) {
    return {
      reason: `${said.name} is in another workspace than ${indexed.record.identifier}.`,
    };
  }
  return { indexed, spec, project: said };
};

const startTextOf = ({ found }: TextParams): string => {
  const { identifier, title } = found.indexed.record;
  const where = found.project === null ? '' : ` on ${found.project.name}`;
  return `Start the Lead${where} from ${identifier}: ${maskKnownSecrets({ text: title })}`;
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
        it: [
          'lavora su LIN-142',
          'avvia una sessione dalla issue del webhook',
          'avvia una sessione per ACME-12',
          'avvia una nuova sessione per ACME-12',
          'nuova sessione per ACME-12',
        ],
        en: [
          'work on LIN-142',
          'start a session from the webhook issue',
          'start a session for ACME-12',
          'start a new session for ACME-12',
          'new session for ACME-12',
        ],
      },
      movesTo: ({ args, state }) => {
        const indexed = indexedRecordOf({ state, recordKey: args.record });
        return indexed !== null && recordSessionId({ record: indexed.record }) !== null
          ? 'record.openSession'
          : null;
      },
      pre: ({ args, state }) => {
        const found = launchableOf({ state, args });
        return 'reason' in found ? found : null;
      },
      describe: ({ args, state }) => {
        const found = launchableOf({ state, args });
        return 'reason' in found ? 'Start a session from the issue' : startTextOf({ found });
      },
      run: async ({ args, env }) => {
        const state = env.getState();
        const found = launchableOf({ state, args });
        if ('reason' in found) {
          return { isOk: false, reason: found.reason };
        }
        const { title } = found.spec.externalTask;
        const goal = found.spec.goalSeed.trim();
        return launchNewSession({
          state,
          getState: env.getState,
          ports,
          workspaceId: found.indexed.workspaceId,
          projectId: found.project?.id ?? null,
          goal: goal === '' ? title : goal,
          title,
          preset: null,
          externalTask: found.spec.externalTask,
        });
      },
    },
  });
