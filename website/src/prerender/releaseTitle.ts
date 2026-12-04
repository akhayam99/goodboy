const MIN_LENGTH = 30;
const PAD = ' | Release notes and what changed';
const TAIL = ' .,;:';

type Params = {
  readonly version: string;
  readonly summary: string;
};

type TextParams = {
  readonly text: string;
};

const trimTail = ({ text }: TextParams) => {
  let end = text.length;
  while (end > 0 && TAIL.includes(text[end - 1])) {
    end -= 1;
  }
  return text.slice(0, end);
};

const firstSentence = ({ text }: TextParams) => {
  const end = text.indexOf('. ');
  return trimTail({ text: end === -1 ? text : text.slice(0, end) });
};

export const releaseTitle = ({ version, summary }: Params) => {
  const theme = firstSentence({ text: summary });
  const title = theme === '' ? `Goodboy ${version}` : `Goodboy ${version}: ${theme}`;
  return title.length < MIN_LENGTH ? `${title}${PAD}` : title;
};
