type Params = {
  readonly task: string;
  readonly title: string;
};

type TextParams = {
  readonly text: string;
};

const SEPARATOR = ' · ';
const SENTENCE_ENDS: ReadonlySet<string> = new Set(['.', '?', '!']);

const withoutSentenceEndOf = ({ text }: TextParams): string => {
  const line = text.trim();
  return SENTENCE_ENDS.has(line.slice(-1)) ? line.slice(0, -1) : line;
};

export const isTaskInTitleOf = ({ task, title }: Params): boolean => {
  const said = withoutSentenceEndOf({ text: task });
  if (said === '') {
    return true;
  }
  const split = title.indexOf(SEPARATOR);
  const ask = split === -1 ? title : title.slice(split + SEPARATOR.length);
  return title.startsWith(said) || ask.startsWith(said);
};
