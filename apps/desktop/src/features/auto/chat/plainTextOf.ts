type Params = {
  readonly text: string | null;
};

const MARKER = /<<[^>]*>>/g;
const PAIR = /\b[a-z][a-z_-]*="[^"]*"/g;
const BLANKS = /\s+/g;

export const plainTextOf = ({ text }: Params): string | null => {
  if (text === null) {
    return null;
  }
  const plain = text.replace(MARKER, ' ').replace(PAIR, ' ').replace(BLANKS, ' ').trim();
  return plain === '' ? null : plain;
};
