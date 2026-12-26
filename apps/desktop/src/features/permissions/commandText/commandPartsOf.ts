import type { CommandMark, CommandPart } from './commandLine';

const UNSEEN =
  / {24,}|[\p{Cc}\p{Cf}\p{Co}\p{Cs}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}\u{2800}]|(?! )\p{Zs}/gu;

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
