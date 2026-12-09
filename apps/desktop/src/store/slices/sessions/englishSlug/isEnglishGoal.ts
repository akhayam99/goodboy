import { detectSessionLanguage } from '@goodboy/core/language';

const ENGLISH_FUNCTION_WORDS: ReadonlySet<string> = new Set([
  'the',
  'and',
  'of',
  'to',
  'is',
  'are',
  'with',
  'this',
  'that',
  'from',
  'when',
  'should',
  'into',
  'not',
  'we',
  'you',
  'our',
  'your',
  'it',
  'be',
  'can',
  'will',
  'have',
  'has',
]);

type Params = {
  readonly text: string;
};

export const isEnglishGoal = ({ text }: Params): boolean => {
  const detected = detectSessionLanguage({ text });
  if (detected !== null) {
    return detected === 'en';
  }
  return text
    .toLowerCase()
    .split(/[^a-z]+/)
    .some((word) => ENGLISH_FUNCTION_WORDS.has(word));
};
