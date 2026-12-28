import { parseInline } from './parseInline';
import { pathSegmentsOf } from './pathSegmentsOf';

const SEPARATOR_RE = /^[\s,;]*(?:and\s*)?$/;

type Params = {
  readonly text: string;
};

export const pathListOf = ({ text }: Params): ReadonlyArray<string> | null => {
  const paths: string[] = [];
  for (const node of parseInline({ text })) {
    if (node.kind === 'text' && SEPARATOR_RE.test(node.value)) {
      continue;
    }
    if (node.kind !== 'code' || pathSegmentsOf({ text: node.value }) === null) {
      return null;
    }
    paths.push(node.value);
  }
  return paths.length > 1 ? paths : null;
};
