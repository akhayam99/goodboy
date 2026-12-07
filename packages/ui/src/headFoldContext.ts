import { createContext, type RefObject } from 'react';

export type HeadFoldParams = {
  readonly isFolded: boolean;
};

export type HeadFold = {
  readonly headRef: RefObject<HTMLElement | null>;
  readonly roomOf: () => number;
  readonly setFolded: (params: HeadFoldParams) => void;
};

export const HeadFoldContext = createContext<HeadFold | null>(null);
