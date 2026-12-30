import { soundDistanceOf } from './soundDistanceOf';
import { soundKeyOf, type SoundRules } from './soundKeyOf';

type Params = {
  readonly heard: string;
  readonly word: string;
  readonly language: string;
};

type KeysParams = {
  readonly heardKey: string;
  readonly wordKey: string;
};

type LanguageParams = Pick<Params, 'language'>;

type LengthParams = {
  readonly length: number;
};

const heardRulesOf = ({ language }: LanguageParams): ReadonlyArray<SoundRules> => {
  if (language === 'it' || language === 'en') {
    return [language];
  }
  return ['it', 'en'];
};

const wordRulesOf = ({ language }: LanguageParams): ReadonlyArray<SoundRules> =>
  language === 'en' ? ['en'] : ['it', 'en'];

const soundLimitOf = ({ length }: LengthParams): number => {
  if (length < 4) {
    return 0;
  }
  return length < 8 ? 0.5 : 1.5;
};

const isAlike = ({ heardKey, wordKey }: KeysParams): boolean => {
  if (heardKey === '' || wordKey === '') {
    return false;
  }
  const firstGap = soundDistanceOf({ left: heardKey.charAt(0), right: wordKey.charAt(0) });
  const length = Math.max(heardKey.length, wordKey.length);
  return (
    firstGap <= 0.5 &&
    soundDistanceOf({ left: heardKey, right: wordKey }) <= soundLimitOf({ length })
  );
};

export const soundsAlike = ({ heard, word, language }: Params): boolean =>
  heardRulesOf({ language }).some((heardRules) => {
    const heardKey = soundKeyOf({ text: heard, rules: heardRules });
    return wordRulesOf({ language }).some((wordRules) =>
      isAlike({ heardKey, wordKey: soundKeyOf({ text: word, rules: wordRules }) }),
    );
  });
