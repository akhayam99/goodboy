type Params = {
  readonly address: string;
  readonly text: string;
};

type PieceParams = {
  readonly piece: string;
};

type WrittenParams = PieceParams & {
  readonly protocol: string;
};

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

const hrefOf = ({ piece, protocol }: WrittenParams): string | null => {
  const lower = piece.toLowerCase();
  const isWhole = lower.startsWith('https://') || lower.startsWith('http://');
  try {
    return new URL(isWhole ? piece : `${protocol}//${piece}`).href;
  } catch {
    return null;
  }
};

export const isAddressWrittenIn = ({ address, text }: Params): boolean => {
  const { href, protocol } = new URL(address);
  return [...text.split(SPACE), ...text.split(BREAK)]
    .flatMap((piece) => [piece, withoutClosers({ piece })])
    .some((piece) => piece !== '' && hrefOf({ piece, protocol }) === href);
};
