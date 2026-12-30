import { EVERYDAY_WORDS } from '../../commands/everydayWords';
import { STOP_WORDS } from '../../commands/resolve/stopWords';
import { commandWordsSlot } from '../commandWordsSlot';
import { DEVELOPER_WORDS } from '../developerWords';
import { VOICE_VERBS } from '../voiceVerbs';

type Known = {
  readonly from: typeof commandWordsSlot.words;
  readonly words: ReadonlySet<string>;
};

const LANGUAGES = ['en', 'it'] as const;

let known: Known | null = null;

export const everydayWordsOf = (): ReadonlySet<string> => {
  const from = commandWordsSlot.words;
  if (known !== null && known.from === from) {
    return known.words;
  }
  const said = [
    ...Object.values(EVERYDAY_WORDS).flat(),
    ...STOP_WORDS,
    ...VOICE_VERBS,
    ...DEVELOPER_WORDS,
    ...Object.values(from?.({ languages: LANGUAGES }) ?? {}).flat(),
  ];
  const words = new Set(said.flatMap((phrase) => phrase.toLowerCase().split(/\s+/u)));
  known = { from, words };
  return words;
};
