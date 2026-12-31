import { LAST_MARKS, WRITTEN_ADDRESS } from './addressMarks';

type Params = {
  readonly address: string;
  readonly text: string;
};

type PieceParams = {
  readonly piece: string;
};

const hrefOf = ({ piece }: PieceParams): string | null => {
  const lower = piece.toLowerCase();
  const start = lower.startsWith('www.') ? 'https://' : 'http://';
  const whole = lower.startsWith('http') ? piece : `${start}${piece}`;
  return URL.canParse(whole) ? new URL(whole).href : null;
};

export const isOnlyAddressIn = ({ address, text }: Params): boolean => {
  const written = text.match(WRITTEN_ADDRESS) ?? [];
  return (
    written.length > 0 &&
    written.every((piece) => hrefOf({ piece: piece.replace(LAST_MARKS, '') }) === address)
  );
};
