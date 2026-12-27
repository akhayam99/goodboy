type Params = {
  readonly text: string;
  readonly from: number;
};

const NEXT = /[\s,;]+(?:e\s+poi|poi|and\s+then|then)\s+/giu;
const TELLS =
  /^(?:dimmi|dirmi|fammi|farmi|avvisami|avvertimi|avvisarmi|tell\s+me|let\s+me|warn\s+me|report)(?!\p{L})/iu;

export const tailCutOf = ({ text, from }: Params): number => {
  const next = [...text.matchAll(NEXT)]
    .filter((match) => match.index >= from)
    .filter((match) => !TELLS.test(text.slice(match.index + match[0].length)));
  return next.at(-1)?.index ?? text.length;
};
