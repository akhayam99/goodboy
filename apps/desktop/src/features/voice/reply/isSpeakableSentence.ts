const SHORT_PAIR = /^[\p{L}\p{N}]{1,4}\/[\p{L}\p{N}]{1,4}$/u;
const FILE_NAME = /^[\w-]+\.[A-Za-z]\w*$/;
const CODE_MARK = /[\`{}<>=\\_]|:\/\/|::|\(\)/;
const EDGE = /^["'([]+|["')\].,;:!?]+$/g;

type Params = {
  readonly sentence: string;
};

type TokenParams = {
  readonly token: string;
};

const isPlainToken = ({ token }: TokenParams): boolean => {
  if (CODE_MARK.test(token)) {
    return false;
  }
  const bare = token.replace(EDGE, '');
  if (bare.includes('/')) {
    return SHORT_PAIR.test(bare);
  }
  return !FILE_NAME.test(bare);
};

export const isSpeakableSentence = ({ sentence }: Params): boolean =>
  /[\p{L}\p{N}]/u.test(sentence) && sentence.split(' ').every((token) => isPlainToken({ token }));
