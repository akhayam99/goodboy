import type { VoiceWord } from '../../../store/slices/voice-words/state';
import { everydayWordsOf } from './everydayWordsOf';
import { isLearnableWord } from './isLearnableWord';
import { soundKeysOf } from './soundKeysOf';

type Params = {
  readonly words: ReadonlyArray<VoiceWord>;
};

type Kept = Params & {
  readonly everyday: ReadonlySet<string>;
  readonly byKey: ReadonlyMap<string, string>;
};

const MIN_KEY = 4;

let kept: Kept | null = null;

export const mendingWordsOf = ({ words }: Params): ReadonlyMap<string, string> => {
  const everyday = everydayWordsOf();
  if (kept !== null && kept.words === words && kept.everyday === everyday) {
    return kept.byKey;
  }
  const byKey = new Map<string, string>();
  const everydayKeys =
    words.length === 0
      ? new Set<string>()
      : new Set([...everyday].flatMap((text) => soundKeysOf({ text })));
  for (const { word } of words) {
    const keys = soundKeysOf({ text: word });
    const isEveryday = keys.some((key) => key.length < MIN_KEY || everydayKeys.has(key));
    if (isEveryday || !isLearnableWord({ word })) {
      continue;
    }
    for (const key of keys) {
      byKey.set(key, byKey.get(key) ?? word);
    }
  }
  kept = { words, everyday, byKey };
  return byKey;
};
