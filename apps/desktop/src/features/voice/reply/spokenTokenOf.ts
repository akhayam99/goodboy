type Params = {
  readonly token: string;
};

type CoreParams = {
  readonly core: string;
};

type EdgedToken = {
  readonly before: string;
  readonly core: string;
  readonly after: string;
};

const WORD_CHAR = /[\p{L}\p{N}]/u;
const ADDRESS = /^https?:\/\/(?:www\.)?([^/?#]+)/i;
const SHORT_PAIR = /^[\p{L}\p{N}]{1,4}\/[\p{L}\p{N}]{1,4}$/u;
const CODE_MARK = /[{}<>=\\]|::/;
const PUNCTUATION = /^[?!:;.,…]+$/;
const FILE_NAME = /^([\w-]+)\.([A-Za-z]\w*)$/;

const edgedOf = ({ token }: Params): EdgedToken => {
  const chars = [...token];
  const start = chars.findIndex((char) => WORD_CHAR.test(char));
  if (start < 0) {
    return { before: '', core: '', after: '' };
  }
  const tail = [...chars].reverse().findIndex((char) => WORD_CHAR.test(char));
  return {
    before: chars.slice(0, start).join(''),
    core: chars.slice(start, chars.length - tail).join(''),
    after: chars.slice(chars.length - tail).join(''),
  };
};

const pathWordsOf = ({ core }: CoreParams): string => {
  if (SHORT_PAIR.test(core)) {
    return core;
  }
  const parts = core.split('/').filter((part) => part !== '');
  if (parts.length === 2 && parts.every((part) => !part.includes('-'))) {
    return parts.join(' ');
  }
  const last = parts.at(-1) ?? '';
  return parts.length > 1 ? last.replaceAll('-', ' ') : last;
};

const wordsIn = ({ core }: CoreParams): string => {
  const host = ADDRESS.exec(core)?.[1];
  if (host !== undefined) {
    return host;
  }
  const plain = pathWordsOf({ core }).replace(FILE_NAME, '$1 $2');
  if (!plain.includes('_')) {
    return plain;
  }
  const words = plain.split('_').filter((part) => part !== '');
  const spaced = words.join(' ');
  return spaced === spaced.toUpperCase() ? spaced.toLowerCase() : spaced;
};

export const spokenTokenOf = ({ token }: Params): string | null => {
  if (CODE_MARK.test(token)) {
    return null;
  }
  const { before, core, after } = edgedOf({ token });
  if (core === '') {
    return PUNCTUATION.test(token) ? token : '';
  }
  const lead = before.replace(/[`/_]/g, '');
  const trail = after.replaceAll('()', '').replace(/[`/_]/g, '');
  return `${lead}${wordsIn({ core: core.replaceAll('`', '') })}${trail}`;
};
