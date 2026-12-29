type Params = { readonly words: string };

const MAX_WORDS = 1_000;
const DOTS = /[\u3002\uFF61]/g;
const RAISED_DOTS =
  /(?<=[\p{L}\p{N}-]{3})[\u00B7\u2027\u2219\u22C5\u30FB](?=(?:ai|app|biz|ch|co|com|de|dev|es|eu|example|fr|info|io|it|net|org|shop|uk)(?![\p{L}\p{N}-]))/giu;
const WRAPPING_LINES =
  /(?<![\p{L}\p{N}_])_{1,8}(?=[\p{L}\p{N}])|(?<=[\p{L}\p{N}])_{1,8}(?![\p{L}\p{N}_])/gu;
const GLUED_LINE = /(?<=\.\p{L}{2,24})_{1,8}(?=[\p{L}\p{N}])/gu;
const UNSEEN = /\p{Cf}/gu;
const SCHEMED = /https?:\/\/([^\s/?#<>"')\]\\]+)/gi;
const BARE =
  /(?<![\p{L}\p{N}._-]|[\p{L}\p{N}._%+-]@)(?:[\p{L}\p{N}-]{1,63}\.){1,8}\p{L}[\p{L}\p{N}-]{1,62}(?![\p{L}\p{N}_@-])/gu;
const SPACED_DOT = /\s\./;
const SPACES_AT_DOT = /\s{0,4}\.\s{0,4}/g;
const DOT_BETWEEN_SPACES = /\s{1,4}\.\s{1,4}/g;
const DOT_AFTER_SPACE =
  /(?<!(?:^|\s)(?:an?|and|any|free|new|or|our|own|the|with|your))\s{1,4}\.(?=(?:ai|app|biz|ch|co|com|de|dev|es|eu|example|fr|info|io|it|net|org|shop|uk)(?![\p{L}\p{N}-]))/giu;
const FILE_NAME =
  /\.(?:tsx?|jsx?|json|csv|pdf|png|jpe?g|svg|txt|log|ya?ml|toml|sql|css|html|docx?|xlsx?)$/i;
const GLUED = /\p{Ll}\.\p{Lu}[^.]*$/u;
const CAPITAL_SITE =
  /^(?:\p{Lu}[\p{L}\p{N}-]{0,62}\.){1,8}(?:Ch|Com|Dev|Eu|Example|Fr|Net|Org|Uk)$/u;

type HostParams = { readonly authority: string };

type TextParams = { readonly text: string };

const authorityHostOf = ({ authority }: HostParams): string | null => {
  try {
    return new URL(`https://${authority}`).hostname.replace(/\.$/, '');
  } catch {
    return null;
  }
};

const textHostsOf = ({ text }: TextParams): ReadonlyArray<string> => {
  const alone = text.split(/[/?#:]/)[0] ?? '';
  const schemed = [...text.matchAll(SCHEMED)].map((found) => found[1] ?? '');
  const bare = (text.replace(SCHEMED, ' ').match(BARE) ?? []).filter(
    (found) =>
      !FILE_NAME.test(found) && (found === alone || CAPITAL_SITE.test(found) || !GLUED.test(found)),
  );
  return [...schemed, ...bare]
    .map((authority) => authorityHostOf({ authority }))
    .filter((host): host is string => host !== null && host !== '');
};

export const wordsHostsOf = ({ words }: Params): ReadonlyArray<string> => {
  const tidy = words
    .slice(0, MAX_WORDS)
    .normalize('NFKC')
    .replace(UNSEEN, '')
    .replace(DOTS, '.')
    .replace(RAISED_DOTS, '.')
    .replace(WRAPPING_LINES, ' ')
    .replace(GLUED_LINE, ' ')
    .trim();
  const joined = SPACED_DOT.test(tidy) ? tidy.replace(SPACES_AT_DOT, '.') : tidy;
  const inline = tidy.replace(DOT_BETWEEN_SPACES, '.').replace(DOT_AFTER_SPACE, '.');
  const texts = /\s/.test(joined) ? [...new Set([tidy, inline])] : [joined];
  return [...new Set(texts.flatMap((text) => textHostsOf({ text })))];
};
