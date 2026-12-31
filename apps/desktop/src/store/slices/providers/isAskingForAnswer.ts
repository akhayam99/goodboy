import { stripAnsi } from '../../../shared/utils/stripAnsi';

type Params = {
  readonly tail: string;
};

const QUESTION_WORDS =
  /\[y\/n\]|\(y\/n\)|\(yes\/no\)|password|passphrase|press (?:enter|return|any key)/i;
const FIELD_START = /^(?:choose|enter|pick|select|type)\b/i;
const MENU_LINE = /^[?❯›]\s/;
const MENU_LINES = 12;

export const isAskingForAnswer = ({ tail }: Params): boolean => {
  const lines = stripAnsi({ text: tail })
    .split(/[\r\n]+/)
    .map((line) => line.trim())
    .filter((line) => line !== '');
  const last = lines.at(-1);
  if (last === undefined) {
    return false;
  }
  if (last.endsWith('?') || QUESTION_WORDS.test(last)) {
    return true;
  }
  if (FIELD_START.test(last) && last.endsWith(':')) {
    return true;
  }
  return lines.slice(-MENU_LINES).some((line) => MENU_LINE.test(line));
};
