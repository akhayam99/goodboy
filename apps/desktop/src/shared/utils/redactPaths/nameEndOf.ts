type Params = {
  readonly text: string;
  readonly from: number;
};

const NEXT_WORD = / ([^\s"`<>|/\\:;!?()[\]{}]{1,64})(?=[\s"`<>|;!?()[\]{}]|:(?![\\/])|$)/y;
const GOES_ON =
  /^(?:is|isn't|was|wasn't|are|not|fail(?:s|ed)?|already|do(?:es|esn't)|did|didn't|exists?|has|hasn't|cannot|can't|could|couldn't|exited|returned|timed|because|will|won't|ENOENT|EPERM|EACCES|EBUSY|EEXIST|ENOTDIR|EISDIR|ENOTEMPTY|EMFILE|EINVAL|ETIMEDOUT)$/;
const SENTENCE_END = /[.:;!?…]$/;

export const nameEndOf = ({ text, from }: Params): number => {
  let end = from;
  while (!SENTENCE_END.test(text.slice(Math.max(0, end - 1), end))) {
    NEXT_WORD.lastIndex = end;
    const word = NEXT_WORD.exec(text)?.[1];
    if (word === undefined || GOES_ON.test(word)) {
      return end;
    }
    end = NEXT_WORD.lastIndex;
  }
  return end;
};
