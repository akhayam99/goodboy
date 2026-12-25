import { confirmVerbsOf } from '../commands/confirmVerbsOf';

type Params = {
  readonly verb: string;
  readonly language: string | null;
  readonly isStrict: boolean;
  readonly isListening: boolean;
};

const YES_WORDS: ReadonlyMap<string, string> = new Map([
  ['it', 'sì'],
  ['es', 'sí'],
  ['fr', 'oui'],
  ['de', 'ja'],
]);

const FIRST_ITALIAN_FORM = 2;

export const wordToSayOf = ({ verb, language, isStrict, isListening }: Params): string => {
  if (!isStrict || !isListening) {
    return YES_WORDS.get(language ?? '') ?? 'yes';
  }
  const forms = confirmVerbsOf({ verb });
  const spoken = language === 'it' ? forms[FIRST_ITALIAN_FORM] : undefined;
  return spoken ?? forms[1] ?? verb.toLowerCase();
};
