import type { ProjectId, SessionId } from '@goodboy/types';
import { forkAutoBranch } from '../../../store/runtime/auto/mount/forkAutoBranch';
import { projectById } from '../../../store/slices/projects/projectIndex';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { sessionLabelOf } from './sessionLabelOf';

type Args = {
  readonly session: SessionId;
  readonly project: ProjectId;
  readonly branch?: string;
};

type NameParams = {
  readonly args: Args;
};

const NOT_HERE = "That project isn't in this session. Add it first.";

const branchNameOf = ({ args }: NameParams): string => (args.branch ?? '').trim();

export const PROJECT_NEW_BRANCH: AnyVoiceCommand = commandFromStoreWrite<Args>({
  command: {
    id: 'project.newBranch',
    area: 'branches',
    page: 'anywhere',
    args: {
      session: { kind: 'session', isScreenDefault: true },
      project: { kind: 'project' },
      branch: { kind: 'text', isOptional: true },
    },
    effect: 'write',
    risk: 'act',
    undo: 'none',
    verb: 'Open the branch',
    phrases: {
      it: [
        'apri il branch retry-cap di ledger-core in questa sessione',
        'crea un altro branch export-totals su ledger-core',
        'aggiungi un branch a ledger-core in questa sessione',
      ],
      en: [
        'open the branch retry-cap of ledger-core in this session',
        'create another branch export-totals on ledger-core',
        'create one more branch for ledger-core here',
      ],
    },
    pre: ({ args, state }) => {
      const isHere = (state.sessionProjectMounts[args.session] ?? []).some(
        (mount) => mount.projectId === args.project,
      );
      return isHere ? null : { reason: NOT_HERE };
    },
    describe: ({ args, state }) => {
      const name = projectById(state.projects, args.project)?.name ?? 'the project';
      const session = sessionLabelOf({ state, sessionId: args.session });
      const branch = branchNameOf({ args });
      return branch === ''
        ? `Open a new branch of ${name} in ${session}`
        : `Open the branch ${branch} of ${name} in ${session}`;
    },
    run: async ({ args, env }) => {
      const branch = branchNameOf({ args });
      const touched = [{ kind: 'session', id: args.session }] as const;
      if (branch === '') {
        const mount = await env
          .getState()
          .forkMount({ sessionId: args.session, projectId: args.project });
        env.showToast({ kind: 'success', message: `Opened ${mount.branch} in its own folder` });
        return { isOk: true, touched };
      }
      const opened = await forkAutoBranch({
        get: env.getState,
        params: { sessionId: args.session, projectId: args.project, branch },
      });
      if (opened.kind !== 'forked') {
        return { isOk: false, reason: opened.error };
      }
      env.showToast({ kind: 'success', message: `Opened ${opened.branch} in its own folder` });
      return { isOk: true, touched };
    },
  },
});
