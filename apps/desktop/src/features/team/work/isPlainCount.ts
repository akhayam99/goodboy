import { COUNT_UNITS } from './COUNT_UNITS';

type Params = {
  readonly text: string;
  readonly from: number;
  readonly to: number;
};

type PartsParams = { readonly text: string };

const NEAR = 40;
const SMALL = /^\d{1,2}$/;
const TIED_BEFORE = /[\p{L}\p{N}\p{Sc}_#/\\.,:=+%-]$/u;
const TIED_AFTER = /^(?:[\p{L}\p{N}\p{Sc}_/\\=+%‰°-])/u;
const GAP = /[\s()[\]*_~`]+/u;
const SIGN_OR_NUMBER = /[\p{Sc}%‰°\p{N}]/u;
const NOT_LETTERS = /[^\p{L}]/gu;

const nearPartsOf = ({ text }: PartsParams): ReadonlyArray<string> =>
  text.split(GAP).filter((part) => part !== '');

const isUnit = ({ text }: PartsParams): boolean =>
  COUNT_UNITS.has(text.replace(NOT_LETTERS, '').toLowerCase());

export const isPlainCount = ({ text, from, to }: Params): boolean => {
  const before = text.slice(Math.max(0, from - NEAR), from);
  const after = text.slice(to, to + NEAR);
  if (!SMALL.test(text.slice(from, to)) || TIED_BEFORE.test(before) || TIED_AFTER.test(after)) {
    return false;
  }
  const last = nearPartsOf({ text: before }).at(-1) ?? '';
  const [next = '', second = ''] = nearPartsOf({ text: after });
  return (
    !SIGN_OR_NUMBER.test(last.slice(-1)) &&
    !SIGN_OR_NUMBER.test(next.slice(0, 1)) &&
    ![last, next, `${next}${second}`].some((near) => isUnit({ text: near }))
  );
};
