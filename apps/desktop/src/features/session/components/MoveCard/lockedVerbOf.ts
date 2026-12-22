import type { CardVerb } from '../../central/next/useActionCardActions';

type Params = {
  readonly verb: CardVerb | null;
  readonly isGone: boolean;
};

export const lockedVerbOf = ({ verb, isGone }: Params): CardVerb | null => {
  if (verb === null || !isGone) {
    return verb;
  }
  return { ...verb, isDisabled: true };
};
