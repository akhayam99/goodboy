type Params = {
  readonly text: string;
  readonly protocol: string;
};

type PieceParams = {
  readonly piece: string;
};

type WrittenParams = PieceParams & Pick<Params, 'protocol'>;

const BREAK = /[\s<>()[\]\u0022\u0027\u0060]/;
const SPACE = /\s/;
const CLOSERS = new Set(['.', ',', ';', ':', '!', '?', ')', ']', '"', "'", '*', '_']);

const withoutClosers = ({ piece }: PieceParams): string => {
  let end = piece.length;
  while (end > 0 && CLOSERS.has(piece[end - 1] ?? '')) {
    end -= 1;
  }
  return piece.slice(0, end);
};

const urlOf = ({ piece, protocol }: WrittenParams): URL | null => {
  const lower = piece.toLowerCase();
  const isWhole = lower.startsWith('https://') || lower.startsWith('http://');
  try {
    return new URL(isWhole ? piece : `${protocol}//${piece}`);
  } catch {
    return null;
  }
};

export const writtenAddressesOf = ({ text, protocol }: Params): ReadonlyArray<URL> =>
  [...text.split(SPACE), ...text.split(BREAK)]
    .flatMap((piece) => [piece, withoutClosers({ piece })])
    .filter((piece) => piece !== '')
    .flatMap((piece) => urlOf({ piece, protocol }) ?? []);
