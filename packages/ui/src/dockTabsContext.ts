import { createContext, type ReactNode } from 'react';
import type { IconGlyph } from './icons';
import type { SegmentNodeParams } from './components/SegmentedTabs';

export type DockTabOption = {
  readonly value: string;
  readonly label: string;
  readonly ariaLabel?: string;
  readonly tooltip?: string;
  readonly hint?: string;
  readonly icon?: IconGlyph;
  readonly onClose?: () => void;
  readonly badge?: ReactNode;
  readonly node?: (params: SegmentNodeParams) => ReactNode;
};

type SelectParams = {
  readonly key: string;
};

type ClaimParams = {
  readonly paneKey: string;
};

export type DockTabs = {
  readonly paneKey: string;
  readonly options: ReadonlyArray<DockTabOption>;
  readonly shown: string;
  readonly add?: ReactNode;
  readonly onSelect: (params: SelectParams) => void;
  readonly takeFocus: (params: ClaimParams) => boolean;
  readonly claim: (params: ClaimParams) => () => void;
};

export const DockTabsContext = createContext<DockTabs | null>(null);
