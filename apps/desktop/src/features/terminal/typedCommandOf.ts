import { isWindows } from '../../shared/platform/isWindows';

const PASTE_START = '\u001B[200~';

const PASTE_END = '\u001B[201~';

const SHIFT_ENTER = '\u001B[13;28;13;1;16;1_\u001B[13;28;13;0;16;1_';

const CONTROL_CHARACTERS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

type Params = {
  readonly text: string;
};

export const typedCommandOf = ({ text }: Params): string => {
  const lines = text
    .replace(/\r\n?/g, '\n')
    .replace(CONTROL_CHARACTERS, '')
    .replace(/\s+$/, '')
    .split('\n');
  if (lines.length === 1) {
    return lines[0] ?? '';
  }
  if (isWindows()) {
    return lines.map((line) => line.replaceAll('\t', '    ')).join(SHIFT_ENTER);
  }
  return `${PASTE_START}${lines.join('\n')}${PASTE_END}`;
};
