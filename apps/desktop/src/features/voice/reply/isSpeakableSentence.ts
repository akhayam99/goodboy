const SHORT_PAIR = /^[\p{L}\p{N}]{1,4}\/[\p{L}\p{N}]{1,4}$/u;
const FILE_NAME = /^[\w-]+\.[A-Za-z]\w*$/;
const CODE_MARK = /[\`{}<>=\\_]|:\/\/|::|\(\)/;
const WORD_CHAR = /[\p{L}\p{N}]/u;

type Params = {
  readonly sentence: string;
};

type TokenParams = {
  readonly token: string;
};

const bareOf = ({ token }: TokenParams): string => {
  const chars = [...token];
  const start = chars.findIndex((char) => WORD_CHAR.test(char));
  const tail = [...chars].reverse().findIndex((char) => WORD_CHAR.test(char));
  return start < 0 ? '' : chars.slice(start, chars.length - tail).join('');
};

const isPlainToken = ({ token }: TokenParams): boolean => {
  if (CODE_MARK.test(token)) {
    return false;
  }
  const bare = bareOf({ token });
  if (token.includes('/')) {
    return SHORT_PAIR.test(bare);
  }
  return !FILE_NAME.test(bare);
};

export const isSpeakableSentence = ({ sentence }: Params): boolean =>
  WORD_CHAR.test(sentence) && sentence.split(' ').every((token) => isPlainToken({ token }));
