import { createContext } from 'react';
import type { ListSelection } from '../../../../shared/hooks/useListSelection';

type ToggleParams = {
  readonly id: string;
  readonly isRange: boolean;
};

export type ArtifactSelectionValue = {
  readonly isChecked: (id: string) => boolean;
  readonly onToggle: (params: ToggleParams) => void;
  readonly onRowClick: ListSelection<string>['onRowClick'];
};

export const ArtifactSelectionContext = createContext<ArtifactSelectionValue | null>(null);
