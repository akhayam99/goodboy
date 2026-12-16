import { EXPLORE_FILE_KIND } from '../../actions/kinds/exploreFile';
import type { CommandPhrases } from '../commandPhrases';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromAction } from '../wrap/commandFromAction';
import { exploreFileTargetFromStore } from './exploreFileTargetFromStore';
import { exploreFilesOf } from './exploreFilesOf';

type FileArg = {
  readonly file: string;
};

type Params = {
  readonly actionId: string;
  readonly verb: string;
  readonly phrases: CommandPhrases;
};

const fileCommand = ({ actionId, verb, phrases }: Params): AnyVoiceCommand =>
  commandFromAction<FileArg>({
    actions: EXPLORE_FILE_KIND.actions,
    actionId,
    area: 'files',
    page: 'anywhere',
    args: { file: { kind: 'file', isScreenDefault: true } },
    effect: 'navigate',
    undo: 'none',
    phrases,
    target: ({ args, state }) => exploreFileTargetFromStore({ state, path: args.file }),
    describe: ({ args, state }) => {
      const found = exploreFilesOf({ state }).find((candidate) => candidate.path === args.file);
      return `${verb} ${found === undefined ? args.file : found.entry.name}`;
    },
    touched: () => [],
  });

export const EXPLORE_FILE_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  fileCommand({
    actionId: 'exploreFile.openInEditor',
    verb: 'Open',
    phrases: {
      it: ["apri questo file nell'editor"],
      en: ['open this file in the editor'],
    },
  }),
  fileCommand({
    actionId: 'exploreFile.reveal',
    verb: 'Show in the folder',
    phrases: {
      it: ['mostra questo file nella cartella'],
      en: ['show this file in its folder'],
    },
  }),
  fileCommand({
    actionId: 'exploreFile.openInTerminalApp',
    verb: 'Open in the terminal app',
    phrases: {
      it: ["apri la cartella di payments-api nell'app del terminale"],
      en: ['open the payments-api folder in the terminal app'],
    },
  }),
];
