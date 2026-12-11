import { createContext } from 'react';

export type ToolbarSlot = {
  readonly element: HTMLElement | null;
};

export const ToolbarSlotContext = createContext<ToolbarSlot | null>(null);
