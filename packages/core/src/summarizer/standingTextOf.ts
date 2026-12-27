export const STANDING_MAX = 90;

const READABLE_MAX = 160;

type Params = {
  readonly value: unknown;
};

export const standingTextOf = ({ value }: Params): string | null => {
  if (typeof value !== 'string') {
    return null;
  }
  const text = value
    .replace(/[`*#]/g, '')
    .split(/\s+/)
    .filter((word) => word !== '')
    .join(' ');
  return text === '' || text.length > READABLE_MAX ? null : text;
};
