import { createContext } from 'react';

export type CondensedHead = {
  readonly isCondensed: boolean;
  readonly setIsCondensed: (isCondensed: boolean) => void;
};

export const CondensedHeadContext = createContext<CondensedHead | null>(null);
