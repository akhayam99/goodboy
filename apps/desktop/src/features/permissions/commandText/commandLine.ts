export type CommandMark = Readonly<{
  kind: 'mark';
  text: string;
  label: string;
  isWarning: boolean;
}>;

export type CommandPart = Readonly<{ kind: 'text'; text: string }> | CommandMark;

export type DrawnLine = Readonly<{
  parts: ReadonlyArray<CommandPart>;
  isWrapped: boolean;
  change?: 'same' | 'add' | 'del' | 'note';
}>;
