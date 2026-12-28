import { parseInline } from './parseInline';
import { pathSegmentsOf } from './pathSegmentsOf';

type Params = {
  readonly content: string;
};

export const isPathItem = ({ content }: Params): boolean => {
  const first = parseInline({ text: content })[0];
  return first?.kind === 'code' && pathSegmentsOf({ text: first.value }) !== null;
};
