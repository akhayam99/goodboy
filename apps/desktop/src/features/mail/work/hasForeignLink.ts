type Params = {
  readonly text: string;
  readonly allowed: string;
};

type FoundParams = { readonly found: string };

const SCHEMED = String.raw`(?<![\p{L}\p{N}])[a-zA-Z][a-zA-Z0-9+.-]{0,20}://\S+|(?<![\p{L}\p{N}])(?:[wW]{3}\.|[mM][aA][iI][lL][tT][oO]:)\S+`;
const ADDRESS = String.raw`[\p{L}\p{N}_.+-]{1,64}@[\p{L}\p{N}_-]{1,63}(?:\.[\p{L}\p{N}_-]{1,63}){1,4}`;
const BARE_DOMAIN = String.raw`(?<![\p{L}\p{N}@._-])(?:[\p{L}\p{N}-]{1,63}\.){1,8}(?:\p{Ll}{2,24}|\p{Lu}{2,24}|\p{Lo}{2,24}|xn--[a-z0-9-]{2,59})(?![\p{L}\p{N}_-])`;
const LINK_OR_ADDRESS = new RegExp(`${SCHEMED}|${ADDRESS}|${BARE_DOMAIN}`, 'gu');
const FILE_NAME =
  /\.(?:tsx?|jsx?|json|csv|pdf|png|jpe?g|svg|txt|log|ya?ml|toml|sql|css|html|docx?|xlsx?)$/i;
const AFTER_LINK = new Set(['.', ',', ';', ':', '!', '?', ')', ']', '"', "'", '»', '”']);

const linkOnlyOf = ({ found }: FoundParams): string => {
  let end = found.length;
  while (end > 0 && AFTER_LINK.has(found.charAt(end - 1))) {
    end -= 1;
  }
  return found.slice(0, end);
};

export const hasForeignLink = ({ text, allowed }: Params): boolean => {
  const known = allowed.toLowerCase();
  return (text.match(LINK_OR_ADDRESS) ?? [])
    .map((found) => linkOnlyOf({ found }))
    .some(
      (link) =>
        !known.includes(link.toLowerCase()) && (link.includes('@') || !FILE_NAME.test(link)),
    );
};
