import { COMMAND_MAP } from './map/commandMap';

const NOT_A_START: ReadonlySet<string> = new Set([
  'a',
  'actual',
  'agente',
  'aiuto',
  'avanti',
  'back',
  'command',
  'cosa',
  'dai',
  'dark',
  'di',
  'dimensione',
  'domanda',
  'forward',
  'il',
  'la',
  'let',
  'light',
  'limit',
  'limite',
  'message',
  'modalità',
  'never',
  'nessun',
  'new',
  'no',
  'number',
  'numero',
  'nuova',
  'ok',
  'più',
  'superfici',
  'sì',
  'tema',
  'the',
  'who',
  'yes',
]);

type PhraseParams = {
  readonly phrase: string;
};

const firstWordOf = ({ phrase }: PhraseParams): string =>
  (phrase.trim().toLowerCase().split(/\s+/)[0] ?? '').replace(/[,.!?]/g, '');

export const COMMAND_STARTS: ReadonlySet<string> = new Set(
  COMMAND_MAP.flatMap((command) => [...command.phrases.it, ...command.phrases.en])
    .map((phrase) => firstWordOf({ phrase }))
    .filter((word) => word !== '' && !NOT_A_START.has(word)),
);
