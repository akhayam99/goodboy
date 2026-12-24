import { createContext } from 'react';

export type SessionHeadSlots = {
  readonly page: HTMLElement | null;
  readonly aside: HTMLElement | null;
  readonly lead: HTMLElement | null;
  readonly frame: HTMLElement | null;
  readonly setPage: (node: HTMLElement | null) => void;
};

export const SessionHeadSlotsContext = createContext<SessionHeadSlots | null>(null);
