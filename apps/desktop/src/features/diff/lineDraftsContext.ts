import { createContext } from 'react';

export type LineDrafts = Map<string, string>;

export const LineDraftsContext = createContext<LineDrafts | null>(null);
