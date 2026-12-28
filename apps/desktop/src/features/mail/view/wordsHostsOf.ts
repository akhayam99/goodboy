type Params = { readonly words: string };

const MAX_WORDS = 1_000;
const DOTS = /[\u3002\uFF61]/g;
const UNSEEN = /\p{Cf}/gu;
const SCHEMED = /https?:\/\/([^\s/?#<>"')\]\\]+)/gi;
const BARE =
  /(?<![\p{L}\p{N}@._-])(?:[\p{L}\p{N}-]{1,63}\.){1,8}\p{L}[\p{L}\p{N}-]{1,62}(?![\p{L}\p{N}_@-])/gu;
const SPACED_DOT = /\s\./;
const SPACES_AT_DOT = /\s{0,4}\.\s{0,4}/g;
const FILE_NAME =
  /\.(?:tsx?|jsx?|json|csv|pdf|png|jpe?g|svg|txt|log|ya?ml|toml|sql|css|html|docx?|xlsx?)$/i;
const GLUED = /\p{Ll}\.\p{Lu}[^.]*$/u;

type HostParams = { readonly authority: string };

const authorityHostOf = ({ authority }: HostParams): string | null => {
  try {
    return new URL(`https://${authority}`).hostname.replace(/\.$/, '');
  } catch {
    return null;
  }
};

export const wordsHostsOf = ({ words }: Params): ReadonlyArray<string> => {
  const tidy = words
    .slice(0, MAX_WORDS)
    .normalize('NFKC')
    .replace(UNSEEN, '')
    .replace(DOTS, '.')
    .trim();
  const joined = SPACED_DOT.test(tidy) ? tidy.replace(SPACES_AT_DOT, '.') : tidy;
  const text = /\s/.test(joined) ? tidy : joined;
  const alone = text.split(/[/?#:]/)[0] ?? '';
  const schemed = [...text.matchAll(SCHEMED)].map((found) => found[1] ?? '');
  const bare = (text.replace(SCHEMED, ' ').match(BARE) ?? []).filter(
    (found) => !FILE_NAME.test(found) && (found === alone || !GLUED.test(found)),
  );
  return [...schemed, ...bare]
    .map((authority) => authorityHostOf({ authority }))
    .filter((host): host is string => host !== null && host !== '');
};
