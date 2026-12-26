import type { CommandMark, CommandPart } from './commandLine';

const UNSEEN =
  /(?<=\S) {24,}(?=\S)|\p{M}{4,}|(?<!\p{Extended_Pictographic})\ufe0f|(?!\ufe0f)[\p{Cc}\p{Cf}\p{Cn}\p{Co}\p{Cs}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}\u2800\ufffc\u{13441}\u{13442}\u{16fe4}\u{1d159}]|(?! )\p{Zs}/gu;

const MARKS = /^(?!\ufe0f)\p{M}{4,}$/u;

const TAB = '\t';

type MarkParams = {
  readonly text: string;
};

const commandMarkOf = ({ text }: MarkParams): CommandMark => {
  if (text === TAB) {
    return { kind: 'mark', text, label: 'Tab', isWarning: false };
  }
  if (text.startsWith(' ')) {
    return { kind: 'mark', text, label: `${text.length} spaces`, isWarning: true };
  }
  if (MARKS.test(text)) {
    return { kind: 'mark', text, label: `${[...text].length} marks`, isWarning: true };
  }
  const code = (text.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, '0');
  return { kind: 'mark', text, label: `U+${code}`, isWarning: true };
};

type Params = {
  readonly line: string;
};

export const commandPartsOf = ({ line }: Params): ReadonlyArray<CommandPart> => {
  const parts: CommandPart[] = [];
  let from = 0;
  for (const match of line.matchAll(UNSEEN)) {
    if (match.index > from) {
      parts.push({ kind: 'text', text: line.slice(from, match.index) });
    }
    parts.push(commandMarkOf({ text: match[0] }));
    from = match.index + match[0].length;
  }
  if (from < line.length) {
    parts.push({ kind: 'text', text: line.slice(from) });
  }
  return parts;
};
