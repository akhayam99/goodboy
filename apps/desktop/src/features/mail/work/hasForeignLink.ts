import { FILE_NAME } from '../../../shared/utils/maskSecrets/FILE_NAME';

type Params = {
  readonly text: string;
  readonly allowed: string;
  readonly isAboutCode?: boolean;
  readonly isWholeOnly?: boolean;
};

type FoundParams = { readonly found: string };

type NameParams = {
  readonly link: string;
  readonly before: string;
  readonly after: string;
};

const SCHEMED = String.raw`(?<![\p{L}\p{N}])[a-zA-Z][a-zA-Z0-9+.-]{0,20}://\S+|(?<![\p{L}\p{N}])(?:[wW]{3}\.|[mM][aA][iI][lL][tT][oO]:)\S+`;
const ADDRESS = String.raw`[\p{L}\p{N}_.+-]{1,64}@[\p{L}\p{N}_-]{1,63}(?:\.[\p{L}\p{N}_-]{1,63}){1,4}`;
const BARE_DOMAIN = String.raw`(?<![\p{L}\p{N}@._-])(?:[\p{L}\p{N}-]{1,63}\.){1,8}(?:\p{Ll}{2,24}|\p{Lu}{2,24}|\p{Lo}{2,24}|xn--[a-z0-9-]{2,59})(?![\p{L}\p{N}_-])`;
const LINK_OR_ADDRESS = new RegExp(`${SCHEMED}|${ADDRESS}|${BARE_DOMAIN}`, 'gu');
const WHOLE_LINK = /^(?:[a-z][a-z0-9+.-]{0,20}:\/\/|www\.|mailto:)/i;
const HAS_SIGN = /[:@]/;
const VERSION =
  /@v?\d{1,6}(?:\.\d{1,6}){1,2}(?:-(?:alpha|beta|canary|dev|next|pre|rc)(?:\.?\d{1,6}){0,3})?$/;
const GOES_ON = /^(?::\d{1,5})?[/?#]/;
const MAX_GOES_ON = 7;
const IN_FOLDER = /[\p{L}\p{N}_-]\/$/u;
const FOLDER_SIGNS = 2;
const AFTER_LINK = new Set(['.', ',', ';', ':', '!', '?', ')', ']', '>', '`', '"', "'", '»', '”']);

const linkOnlyOf = ({ found }: FoundParams): string => {
  let end = found.length;
  while (end > 0 && AFTER_LINK.has(found.charAt(end - 1))) {
    end -= 1;
  }
  return found.slice(0, end);
};

const isNameInCode = ({ link, before, after }: NameParams): boolean =>
  (!HAS_SIGN.test(link) || VERSION.test(link)) &&
  (!GOES_ON.test(after) || (after.startsWith('/') && IN_FOLDER.test(before)));

export const hasForeignLink = ({
  text,
  allowed,
  isAboutCode = false,
  isWholeOnly = false,
}: Params): boolean => {
  const known = allowed.toLowerCase();
  return [...text.matchAll(LINK_OR_ADDRESS)].some(({ 0: found, index }) => {
    const link = linkOnlyOf({ found });
    if (known.includes(link.toLowerCase())) {
      return false;
    }
    const isWhole = WHOLE_LINK.test(link);
    if (isWhole || isWholeOnly) {
      return isWhole;
    }
    if (!link.includes('@') && FILE_NAME.test(link)) {
      return false;
    }
    const end = index + link.length;
    const before = text.slice(Math.max(0, index - FOLDER_SIGNS), index);
    const after = text.slice(end, end + MAX_GOES_ON);
    return !isAboutCode || !isNameInCode({ link, before, after });
  });
};
