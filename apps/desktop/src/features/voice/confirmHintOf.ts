import { confirmVerbsOf } from '../commands/confirmVerbsOf';

type Params = {
  readonly verb: string;
  readonly isSpoken: boolean;
  readonly isStrict: boolean;
  readonly isListening: boolean;
  readonly refusedWord: string | null;
};

export const confirmHintOf = ({
  verb,
  isSpoken,
  isStrict,
  isListening,
  refusedWord,
}: Params): string => {
  if (!isSpoken) {
    return 'Press Enter. Esc cancels.';
  }
  if (!isStrict) {
    return 'Say yes or press Enter. Esc cancels.';
  }
  const word = confirmVerbsOf({ verb })[1] ?? verb.toLowerCase();
  const ask = isListening
    ? `Say “${word}” or press Enter.`
    : `Say yes or “${word}”, or press Enter.`;
  return refusedWord === null
    ? `${ask} Esc cancels.`
    : `“${refusedWord}” doesn't confirm this. ${ask}`;
};
