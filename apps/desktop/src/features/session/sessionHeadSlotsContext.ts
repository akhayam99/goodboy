import { createContext } from 'react';

export type HeadClaimParams = {
  readonly part: 'page' | 'reading' | 'row';
  readonly isClaimed: boolean;
};

export type SessionHeadSlots = {
  readonly page: HTMLElement | null;
  readonly row: HTMLElement | null;
  readonly aside: HTMLElement | null;
  readonly lead: HTMLElement | null;
  readonly frame: HTMLElement | null;
  readonly isPageClaimed: boolean;
  readonly isReadingClaimed: boolean;
  readonly isRowClaimed: boolean;
  readonly setPage: (node: HTMLElement | null) => void;
  readonly setRow: (node: HTMLElement | null) => void;
  readonly claim: (params: HeadClaimParams) => void;
};

export const SessionHeadSlotsContext = createContext<SessionHeadSlots | null>(null);
