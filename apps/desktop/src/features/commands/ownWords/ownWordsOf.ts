import { withoutCallOf } from '../../voice/withoutCallOf';
import { addressedPartsOf } from './addressedPartsOf';
import { alignedSpanOf } from './alignedSpanOf';
import { fillerSpansOf } from './fillerSpansOf';
import { goalOpeningOf } from './goalOpeningOf';
import { isAskedOfAssistant } from './isAskedOfAssistant';
import { isReplyOnly } from './isReplyOnly';
import { tailCutOf } from './tailCutOf';
import { withoutFalseStartOf } from './withoutFalseStartOf';
import { withoutStumblesOf } from './withoutStumblesOf';

type Place = {
  readonly ordinal: number;
  readonly count: number;
  readonly isLast: boolean;
  readonly hasStepBefore?: boolean;
};

type Params = Place & {
  readonly text: string;
  readonly said: string;
  readonly askedAbout?: string;
  readonly isPicked?: boolean;
  readonly isSpoken?: boolean;
};

type OwnWords = {
  readonly words: string;
  readonly said: string;
  readonly isCopied: boolean;
  readonly isCut: boolean;
};

type CutParams = Place & {
  readonly text: string;
  readonly said: string;
};

type TextParams = {
  readonly text: string;
};

type CleanParams = TextParams & Required<Pick<Params, 'isSpoken'>>;

const EDGES = /^[\s,;:]+|[\s,;:]+$/gu;
const LEADING = /^[\s,.\u2026]+/u;
const COURTESY =
  /^(?:(?:eh|um|h+m+|so|senti)(?=[\s,.]))?(?:[\s,.!]*(?:ok|okay|allora|adesso|ora|poi|e|now|then|and|please|per\s+favore|puoi|potresti|can\s+you|could\s+you|would\s+you))*[\s,.!]*$/iu;

const trimmedOf = ({ text }: TextParams): string => text.replace(EDGES, '');

const cleanOf = ({ text, isSpoken }: CleanParams): string => {
  if (!isSpoken) {
    return withoutFalseStartOf({ text: withoutCallOf({ text }) });
  }
  const [filler] = fillerSpansOf({ text });
  const begun = filler?.from === 0 ? text.slice(filler.to).replace(LEADING, '') : text;
  const called = withoutCallOf({ text: begun });
  return withoutStumblesOf({ text: withoutFalseStartOf({ text: called }) });
};

const cutOf = ({
  text,
  said,
  ordinal,
  count,
  isLast,
  hasStepBefore = false,
}: CutParams): OwnWords => {
  const span = alignedSpanOf({ text, said });
  const isCopied = span !== null;
  const parts = addressedPartsOf({ text: said });
  const [first] = parts;
  const isOpening = first !== undefined && COURTESY.test(said.slice(0, first.at));
  const whole = { words: trimmedOf({ text: said }), said, isCopied, isCut: false };
  if (count > 1) {
    const part =
      parts.length === count && (isOpening || hasStepBefore) ? parts[ordinal] : undefined;
    return part === undefined || part.to <= part.from
      ? whole
      : { ...whole, words: trimmedOf({ text: said.slice(part.from, part.to) }), isCut: true };
  }
  const opening = isOpening ? first.from : first === undefined ? goalOpeningOf({ text: said }) : 0;
  const later = first?.from ?? span?.from ?? 0;
  const from = opening !== null && opening > 0 ? opening : hasStepBefore ? later : 0;
  const to = isLast ? said.length : tailCutOf({ text: said, from: span?.to ?? from });
  return {
    ...whole,
    words: trimmedOf({ text: said.slice(from, to) }),
    isCut: to < said.length || (from > 0 && from !== opening),
  };
};

const chosenOf = ({
  text,
  said: heard,
  askedAbout,
  isPicked = false,
  isSpoken = false,
  ...place
}: Params): OwnWords | null => {
  const said = cleanOf({ text: heard, isSpoken });
  const about = askedAbout === undefined ? null : cleanOf({ text: askedAbout, isSpoken });
  if (alignedSpanOf({ text, said }) !== null && !isPicked) {
    return cutOf({ text, said, ...place });
  }
  const isReply = isPicked || isReplyOnly({ text: said });
  const isAboutCopied = about !== null && alignedSpanOf({ text, said: about }) !== null;
  if (!isReply && !isAboutCopied) {
    return cutOf({ text, said, ...place });
  }
  const isForAgent =
    about !== null &&
    (isAboutCopied ||
      addressedPartsOf({ text: about }).length > 0 ||
      !isAskedOfAssistant({ text: about }));
  return isForAgent ? cutOf({ text, said: about, ...place }) : null;
};

export const ownWordsOf = ({ text, said, ...rest }: Params): OwnWords | null => {
  const own = chosenOf({ text, said, ...rest });
  return own === null || own.words === '' ? null : own;
};
