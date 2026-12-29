type Params = {
  readonly text: string;
};

const MARK_PATTERN =
  /\\(?=[!-/:-@[-`{-~])|`|(?<![\p{L}\p{N}])[*_]|\*(?=\*)|_(?=_)|~(?=~)|\[(?=\[|[^\]\n]{0,300}\]\()/gu;
const TAG_PATTERN = /&lt;(?=[a-z/!]|&lt;)/gi;

export const slackMarkdownWordsOf = ({ text }: Params): string =>
  text.replace(MARK_PATTERN, '\\$&').replace(TAG_PATTERN, '\\&lt;');
