import type { ScopeLabel } from './terminalScope';
import { baseNameOf } from '../../../../shared/utils/nativePath/baseNameOf';

type Params = {
  readonly label: ScopeLabel;
};

export type ScopeNames = {
  readonly compact: string;
  readonly full: string;
};

export const scopeNamesOf = ({ label }: Params): ScopeNames => {
  const hasOwnName = label.isMono && !label.place.endsWith('/');
  const segment = hasOwnName ? baseNameOf({ path: label.place }) : label.place;
  return {
    compact: segment === '' ? label.place : segment,
    full: [label.project, label.place, label.folder]
      .filter((part): part is string => part !== null && part !== '')
      .join(' · '),
  };
};
