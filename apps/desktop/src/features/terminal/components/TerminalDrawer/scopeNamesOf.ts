import type { ScopeLabel } from './terminalScope';

type Params = {
  readonly label: ScopeLabel;
};

export type ScopeNames = {
  readonly compact: string;
  readonly full: string;
};

export const scopeNamesOf = ({ label }: Params): ScopeNames => {
  const segment = label.isMono ? (label.place.split('/').at(-1) ?? label.place) : label.place;
  return {
    compact: segment === '' ? label.place : segment,
    full: [label.project, label.place, label.folder]
      .filter((part): part is string => part !== null && part !== '')
      .join(' · '),
  };
};
