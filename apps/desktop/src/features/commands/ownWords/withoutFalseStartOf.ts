import { addressedPartsOf } from './addressedPartsOf';
import { falseStartOf } from './falseStartOf';
import { goalOpeningOf } from './goalOpeningOf';
import { isQuotedAt } from './isQuotedAt';
import { quotedSpansOf } from './quotedSpansOf';

type Params = {
  readonly text: string;
};

const BREAK_OFF = /\.\.+|[\u2026\u2013\u2014]|\s-\s/gu;
const EDGE = /^[\s,.]+/u;
const PAUSE_AFTER = /[\s:,]+$/u;

const withoutGoalStartOf = ({ text }: Params): string => {
  const stop = [...text.matchAll(BREAK_OFF)].at(-1);
  if (stop === undefined) {
    return text;
  }
  const rest = text.slice(stop.index + stop[0].length).replace(EDGE, '');
  const before = text.slice(0, stop.index + stop[0].length);
  const isFalse =
    goalOpeningOf({ text: rest }) !== null && falseStartOf({ before, message: rest }) !== null;
  return isFalse ? rest : text;
};

export const withoutFalseStartOf = ({ text }: Params): string => {
  const quoted = quotedSpansOf({ text });
  const parts = addressedPartsOf({ text })
    .filter(({ at }) => !isQuotedAt({ at, quoted }))
    .map(({ at, from, to }) => {
      const address = text.slice(at, from).replace(PAUSE_AFTER, '');
      return { at, end: at + address.length, address: address.toLowerCase(), from, to };
    });
  const last = parts.at(-1);
  if (last === undefined) {
    return withoutGoalStartOf({ text });
  }
  let kept = text.slice(last.at);
  let next = last;
  for (let index = parts.length - 1; index >= 0; index -= 1) {
    const at = parts[index]?.at ?? 0;
    const previous = parts[index - 1];
    const isSameAddress = previous?.address === next.address;
    const kind = falseStartOf({
      before: text.slice(previous?.end ?? 0, at),
      message: text.slice(next.from, next.to),
      isSaidAgain: isSameAddress,
    });
    const isFalse =
      kind === 'corrected' || (kind === 'broken' && (previous === undefined || isSameAddress));
    if (isFalse) {
      continue;
    }
    kept = `${text.slice(previous?.at ?? 0, at)}${kept}`;
    next = previous ?? next;
  }
  return kept;
};
