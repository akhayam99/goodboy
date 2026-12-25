import type { ReactNode } from 'react';
import type { ItemWorkState } from '../../../live-state/itemWork/itemWorkWords';

type RowParts = {
  readonly footnote?: string;
  readonly work: ReactNode;
  readonly isAgentWorking: boolean;
  readonly action: ReactNode;
  readonly hint: ReactNode;
  readonly isExpanded?: boolean;
  readonly controlsId?: string;
  readonly onOpen: () => void;
};

export type RenderRow = (parts: RowParts) => ReactNode;

export type ResultParams = {
  readonly state: ItemWorkState;
};
