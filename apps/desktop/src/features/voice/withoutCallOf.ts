type Params = {
  readonly text: string;
};

const OPENER = '(?:hey|ehi|hei|hi|hello|ciao|ok|okay)[,!]?\\s+';
const ENDS = '(?:[,.:;!?…]*\\s+|[,:;!]\\s*)';
const BREAKS = '(?:[,.:;!?…]+\\s+|[,:;!]\\s*)';
const CALLS: ReadonlyArray<RegExp> = [
  new RegExp(`^(?:${OPENER})?(?:fido|faido|phido)${ENDS}`, 'iu'),
  new RegExp(`^${OPENER}(?:goodboy|good boy)${ENDS}`, 'iu'),
  new RegExp(`^(?:goodboy|good boy)${BREAKS}`, 'iu'),
];

export const withoutCallOf = ({ text }: Params): string => {
  const said = text.trim();
  for (const call of CALLS) {
    const rest = said.replace(call, '');
    if (rest !== said && /[\p{L}\p{N}]/u.test(rest)) {
      return rest;
    }
  }
  return said;
};
