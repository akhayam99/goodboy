type Params = {
  readonly text: string | null;
};

const HEADER = 'Untrusted text from ';

export const plainTextOf = ({ text }: Params): string | null => {
  if (text === null || !text.startsWith(HEADER)) {
    return text;
  }
  const lines = text.split('\n');
  return lines.length < 4 ? text : lines.slice(2, -1).join('\n');
};
