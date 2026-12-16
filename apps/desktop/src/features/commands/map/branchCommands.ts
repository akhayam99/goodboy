import { BRANCH_KIND } from '../../actions/kinds/branch';
import { branchTargetOf } from '../../storage/branches/branchTargetOf';
import { listedProjectBranches } from '../../storage/branches/listedProjectBranches';
import type { CommandEffect } from '../commandEffect';
import type { CommandPhrases } from '../commandPhrases';
import type { CommandUndo } from '../commandUndo';
import type { ResolvedArgs } from '../resolvedArgs';
import type { AnyVoiceCommand, CommandReadParams } from '../voiceCommand';
import { commandFromAction } from '../wrap/commandFromAction';

type BranchArg = {
  readonly branch: string;
};

type Params = {
  readonly actionId: string;
  readonly verb: string;
  readonly effect: CommandEffect;
  readonly undo: CommandUndo;
  readonly phrases: CommandPhrases;
};

const branchCommand = ({ actionId, verb, effect, undo, phrases }: Params): AnyVoiceCommand => {
  const base = commandFromAction<BranchArg>({
    actions: BRANCH_KIND.actions,
    actionId,
    area: 'storage',
    page: 'anywhere',
    args: { branch: { kind: 'projectBranch' } },
    effect,
    undo,
    phrases,
    target: ({ args, state }) => branchTargetOf({ state, key: args.branch, now: Date.now() }),
    describe: ({ args, state }) => {
      const listed = listedProjectBranches({ state, now: Date.now() }).find(
        (candidate) => candidate.key === args.branch,
      );
      return listed === undefined
        ? `${verb} the branch`
        : `${verb} ${listed.entry.branch.name} in ${listed.project.name}`;
    },
    touched: ({ args }) => [{ kind: 'projectBranch', id: args.branch }],
  });
  return {
    ...base,
    prepare: async ({ env }) => {
      const state = env.getState();
      const projectIds = state.projects
        .filter((project) => project.kind === 'repo' && project.disconnectedAt === undefined)
        .map((project) => project.id)
        .filter((projectId) => state.branchScans[projectId]?.status !== 'ready');
      if (projectIds.length === 0) {
        return;
      }
      await state.loadProjectBranches({ projectIds });
    },
  };
};

const OPEN_SESSION = branchCommand({
  actionId: 'branch.openSession',
  verb: 'Open the session of',
  effect: 'navigate',
  undo: 'none',
  phrases: {
    it: [
      'apri la sessione del branch',
      'vai alla sessione di questo branch',
      'passa al branch release',
      'passa al branch fix-retry',
    ],
    en: [
      'open the session of the branch',
      'go to the session of this branch',
      'switch to the release branch',
      'switch to branch fix-retry',
    ],
  },
});

const noSessionReasonOf = ({ args, state }: CommandReadParams<ResolvedArgs>): string => {
  const listed = listedProjectBranches({ state, now: Date.now() }).find(
    (candidate) => candidate.key === args.branch,
  );
  return listed === undefined
    ? 'No session works on that branch.'
    : `No session works on ${listed.entry.branch.name}. Say "new session on ${listed.project.name}" to start one.`;
};

export const BRANCH_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  {
    ...OPEN_SESSION,
    pre: ({ args, state }) =>
      OPEN_SESSION.pre({ args, state }) === null
        ? null
        : { reason: noSessionReasonOf({ args, state }) },
  },
  branchCommand({
    actionId: 'branch.delete',
    verb: 'Delete',
    effect: 'delete',
    undo: 'toast',
    phrases: {
      it: ['cancella il branch', 'elimina il branch vecchio'],
      en: ['delete the branch', 'remove the old branch'],
      es: ['borra la rama'],
      fr: ['supprime la branche'],
      de: ['lösche den branch'],
    },
  }),
];
