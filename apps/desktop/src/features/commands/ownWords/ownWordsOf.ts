import { withoutCallOf } from '../../voice/withoutCallOf';
import { addressedPartsOf } from './addressedPartsOf';
import { alignedSpanOf } from './alignedSpanOf';
import { isReplyOnly } from './isReplyOnly';

type Params = {
  readonly text: string;
  readonly sources: ReadonlyArray<string>;
  readonly ordinal: number;
  readonly count: number;
  readonly isLast: boolean;
};

type OwnWords = {
  readonly words: string;
  readonly said: string;
  readonly isCopied: boolean;
};

type CutParams = Pick<Params, 'text' | 'ordinal' | 'count' | 'isLast'> & {
  readonly said: string;
};

type TextParams = {
  readonly text: string;
};

const TO_ASSISTANT =
  /[\s,.;]+(?:(?:e|and)\s+)?(?:(?:poi|then)\s+)?(?:dimmi|fammi\s+sapere|avvisami|avvertimi|tell\s+me|let\s+me\s+know|warn\s+me)(?!\p{L}).*$/isu;
const NEXT_ACTION = /[\s,;]+(?:e\s+poi|poi|and\s+then|then)\s.*$/isu;
const EDGES = /^[\s,;:]+|[\s,;:]+$/gu;

const trimmedOf = ({ text }: TextParams): string => text.replace(EDGES, '');

const cutOf = ({ text, said, ordinal, count, isLast }: CutParams): OwnWords => {
  const parts = addressedPartsOf({ text: said });
  const span = alignedSpanOf({ text, said });
  if (span === null) {
    const part = parts.length === count ? parts[ordinal] : parts.at(-1);
    const whole = part === undefined ? said : said.slice(part.from, part.to);
    const mine = isLast || part === undefined ? whole : whole.replace(NEXT_ACTION, '');
    return {
      words: trimmedOf({ text: mine.replace(TO_ASSISTANT, '') }),
      said,
      isCopied: false,
    };
  }
  const part = parts.filter((candidate) => candidate.from <= span.from).at(-1);
  if (part === undefined) {
    const next = parts.find((candidate) => candidate.at >= span.to)?.at ?? said.length;
    const to = isLast && span.share < 1 ? next : span.to;
    return { words: trimmedOf({ text: said.slice(span.from, to) }), said, isCopied: true };
  }
  const to = isLast ? part.to : Math.max(span.to, part.from);
  return {
    words: trimmedOf({ text: said.slice(part.from, to).replace(TO_ASSISTANT, '') }),
    said,
    isCopied: true,
  };
};

export const ownWordsOf = ({ text, sources, ...place }: Params): OwnWords | null => {
  const heard = sources.map((source) => withoutCallOf({ text: source }));
  const copied = heard.find((said) => alignedSpanOf({ text, said }) !== null);
  const fullest = heard.find((said) => !isReplyOnly({ text: said }));
  const said = copied ?? fullest ?? heard[0];
  return said === undefined ? null : cutOf({ text, said, ...place });
};
