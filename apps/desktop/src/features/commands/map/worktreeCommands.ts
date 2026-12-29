import { WORKTREE_KIND } from '../../actions/kinds/worktree';
import { folderRemoveCopyOf } from '../../storage/folderRemoveCopyOf';
import { worktreeTargetOf } from '../../storage/worktreeTargetOf';
import type { CommandEffect } from '../commandEffect';
import type { CommandPhrases } from '../commandPhrases';
import type { ConfirmPrompt } from '../confirmPrompt';
import type { ResolvedArgs } from '../resolvedArgs';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromAction } from '../wrap/commandFromAction';
import type { AppStore } from '../../../store/store';
import { WORKTREE_LEARN } from './worktreeLearn';
import { folderNameOf } from '../../../shared/utils/nativePath/folderNameOf';

type WorktreeArg = {
  readonly worktree: string;
};

type Params = {
  readonly actionId: string;
  readonly verb: string;
  readonly effect: CommandEffect;
  readonly phrases: CommandPhrases;
  readonly unchanged?: string;
  readonly keptNoun?: string;
  readonly isRemove?: boolean;
};

type ConfirmParams = {
  readonly args: ResolvedArgs;
  readonly state: AppStore;
};

const removeConfirmOf = ({ args, state }: ConfirmParams): ConfirmPrompt | null => {
  const path = args['worktree'];
  if (typeof path !== 'string') {
    return null;
  }
  const folder = state.storageFolders.find((candidate) => candidate.path === path);
  const intent = worktreeTargetOf({ state, path, now: Date.now() })?.facts.removeIntent ?? null;
  if (folder === undefined || intent === null) {
    return null;
  }
  const copy = folderRemoveCopyOf({ folder, intent });
  return { text: copy.title, verb: copy.confirmLabel };
};

const worktreeCommand = ({
  actionId,
  verb,
  effect,
  phrases,
  unchanged,
  keptNoun,
  isRemove,
}: Params): AnyVoiceCommand => {
  const base = commandFromAction<WorktreeArg>({
    actions: WORKTREE_KIND.actions,
    actionId,
    area: 'storage',
    page: 'anywhere',
    args: { worktree: { kind: 'worktree', isScreenDefault: true } },
    effect,
    undo: 'none',
    phrases,
    target: ({ args, state }) => worktreeTargetOf({ state, path: args.worktree, now: Date.now() }),
    describe: ({ args, state }) => {
      const folder = state.storageFolders.find((candidate) => candidate.path === args.worktree);
      const name =
        folder === undefined || folder.branch === ''
          ? folderNameOf({ path: args.worktree })
          : folder.branch;
      return `${verb} ${name}`;
    },
    touched: ({ args }) => [{ kind: 'worktree', id: args.worktree }],
    ...(unchanged === undefined ? {} : { unchanged }),
    ...(keptNoun === undefined ? {} : { keptNoun }),
  });
  return {
    ...base,
    prepare: async ({ env }) => {
      const state = env.getState();
      if (state.storageFolders.length > 0) {
        return;
      }
      await state.loadStorage({ shouldMeasureAll: false });
    },
    ...(isRemove === true ? { confirmNow: removeConfirmOf } : {}),
  };
};

export const WORKTREE_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  worktreeCommand({
    actionId: 'worktree.reveal',
    verb: 'Reveal',
    effect: 'navigate',
    phrases: {
      it: ['mostra il worktree nel finder', 'apri la cartella del worktree'],
      en: ['show the worktree in the finder', 'open the worktree folder'],
    },
  }),
  worktreeCommand({
    actionId: 'worktree.editor',
    verb: 'Open the editor on',
    effect: 'navigate',
    phrases: {
      it: ["apri il worktree nell'editor", 'apri il worktree'],
      en: ['open the worktree in the editor', 'open the worktree'],
      es: ['abre el worktree'],
      fr: ['ouvre le worktree'],
      de: ['öffne den worktree'],
    },
  }),
  worktreeCommand({
    actionId: 'worktree.terminalApp',
    verb: 'Open the terminal app on',
    effect: 'navigate',
    phrases: {
      it: ["apri il worktree nell'app del terminale"],
      en: ['open the worktree in the terminal app'],
    },
  }),
  worktreeCommand({
    actionId: 'worktree.keepDays',
    verb: 'Keep for 30 days',
    effect: 'write',
    phrases: {
      it: ['tieni il worktree per trenta giorni'],
      en: ['keep the worktree for thirty days'],
    },
  }),
  worktreeCommand({
    actionId: 'worktree.keep',
    verb: 'Keep',
    effect: 'write',
    phrases: {
      it: ['tieni il worktree', 'non cancellare il worktree'],
      en: ['keep the worktree', "don't clean up the worktree"],
    },
  }),
  worktreeCommand({
    actionId: 'worktree.stopKeeping',
    verb: 'Stop keeping',
    effect: 'write',
    phrases: {
      it: ['smetti di tenere il worktree'],
      en: ['stop keeping the worktree'],
    },
  }),
  worktreeCommand({
    actionId: 'worktree.remove',
    verb: 'Remove the folder of',
    effect: 'delete',
    unchanged: 'The worktree is still there.',
    keptNoun: 'worktree',
    isRemove: true,
    phrases: {
      it: ['rimuovi il worktree', 'cancella la cartella del worktree'],
      en: ['remove the worktree', 'delete the worktree folder'],
      es: ['elimina el worktree'],
      fr: ['supprime le worktree'],
      de: ['entferne den worktree'],
    },
  }),
  WORKTREE_LEARN,
];
