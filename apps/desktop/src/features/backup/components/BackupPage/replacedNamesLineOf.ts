import { joinWords } from '../../../../shared/utils/joinWords';

const NAMES_SHOWN = 3;

type Params = {
  readonly names: ReadonlyArray<string>;
};

export const replacedNamesLineOf = ({ names }: Params): string | null => {
  if (names.length === 0) {
    return null;
  }
  const rest = names.length - NAMES_SHOWN;
  const words = rest > 0 ? [...names.slice(0, NAMES_SHOWN), `${rest} more`] : names;
  return `Different here, and replaced: ${joinWords({ words })}.`;
};
