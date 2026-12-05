import { elementNameOf } from './elementNameOf';
import type { BrowserPickedElement } from './types';

type Params = {
  readonly picks: ReadonlyArray<BrowserPickedElement>;
};

export const pickHeadOf = ({ picks }: Params): string => {
  const first = picks[0];
  if (picks.length > 1 || first === undefined) {
    return `${picks.length} elements`;
  }
  const name =
    first.component === null ? elementNameOf({ element: first }) : `<${first.component}>`;
  if (first.source === null) {
    return first.component === null ? name : `${name}  ${first.label}`;
  }
  return `${name}  ${first.source.path.replace(/^\/+/, '')}:${first.source.line}`;
};
