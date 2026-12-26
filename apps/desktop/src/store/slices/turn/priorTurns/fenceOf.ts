type LineParams = {
  readonly line: string;
};

type Fence = {
  readonly marks: string;
  readonly info: string;
};

const FENCE = /^ {0,3}(`{3,}|~{3,})/;

export const fenceOf = ({ line }: LineParams): Fence | null => {
  const match = FENCE.exec(line);
  const marks = match?.[1];
  if (match === null || marks === undefined) {
    return null;
  }
  const rest = line.slice(match[0].length).trim();
  const isInlineCode = marks.startsWith('`') && rest.includes('`');
  return isInlineCode ? null : { marks, info: rest };
};
