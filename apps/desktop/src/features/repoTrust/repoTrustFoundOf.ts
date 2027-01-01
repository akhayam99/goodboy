import { configPieceOf, type ConfigPieceKind } from './configPieceOf';

type Params = {
  readonly files: ReadonlyArray<string>;
};

type KindParams = Params & {
  readonly kind: ConfigPieceKind;
};

type WordsParams = {
  readonly names: ReadonlyArray<string>;
  readonly one: string;
  readonly many: string;
};

const MAX_NAMES = 3;

const LIST = new Intl.ListFormat('en', { type: 'conjunction' });

const WORDS: ReadonlyArray<readonly [ConfigPieceKind, string]> = [
  ['hooks', 'hooks'],
  ['servers', 'tool servers'],
  ['plugins', 'plugins'],
  ['git', 'a git config that runs programs'],
  ['settings', 'agent settings'],
];

const pieceNamesOf = ({ files, kind }: KindParams): ReadonlyArray<string> => [
  ...new Set(
    files
      .map((file) => configPieceOf({ file }))
      .filter((piece) => piece.kind === kind)
      .map((piece) => piece.name),
  ),
];

const namedPiecesOf = ({ names, one, many }: WordsParams): ReadonlyArray<string> => {
  if (names.length === 0) {
    return [];
  }
  const more = names.length - MAX_NAMES;
  const shown = names.slice(0, MAX_NAMES).join(', ');
  const rest = more > 0 ? ` and ${more} more` : '';
  const list = shown === '' ? '' : ` (${shown}${rest})`;
  return [`${names.length === 1 ? one : many}${list}`];
};

export const repoTrustFoundOf = ({ files }: Params): string =>
  LIST.format([
    ...namedPiecesOf({
      names: pieceNamesOf({ files, kind: 'skill' }),
      one: 'a skill that can run commands by itself',
      many: 'skills that can run commands by themselves',
    }),
    ...namedPiecesOf({
      names: pieceNamesOf({ files, kind: 'skillFolder' }),
      one: 'a skill folder that holds more than a skill',
      many: 'skill folders that hold more than skills',
    }),
    ...namedPiecesOf({
      names: pieceNamesOf({ files, kind: 'command' }),
      one: 'a slash command that can run programs by itself',
      many: 'slash commands that can run programs by themselves',
    }),
    ...namedPiecesOf({
      names: pieceNamesOf({ files, kind: 'agent' }),
      one: 'an agent that can run commands by itself',
      many: 'agents that can run commands by themselves',
    }),
    ...WORDS.filter(([kind]) => pieceNamesOf({ files, kind }).length > 0).map(([, words]) => words),
  ]);
