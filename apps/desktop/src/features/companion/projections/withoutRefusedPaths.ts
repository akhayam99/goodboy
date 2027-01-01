import { isRefusedPath } from './isRefusedPath';
import { safeTextOf } from './safeTextOf';

type TextParams = {
  readonly text: string;
};

type Params = {
  readonly value: unknown;
};

const PATH_START = /^(?:~|[A-Za-z]:|[\\/])+/;

const sentTextOf = ({ text }: TextParams): string => {
  let sent = text;
  while (isRefusedPath({ text: sent })) {
    sent = safeTextOf({ text: sent, max: sent.length }).replace(PATH_START, '');
  }
  return sent;
};

export const withoutRefusedPaths = ({ value }: Params): unknown => {
  if (typeof value === 'string') {
    return sentTextOf({ text: value });
  }
  if (Array.isArray(value)) {
    return value.map((item: unknown) => withoutRefusedPaths({ value: item }));
  }
  if (typeof value !== 'object' || value === null) {
    return value;
  }
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, withoutRefusedPaths({ value: item })]),
  );
};
