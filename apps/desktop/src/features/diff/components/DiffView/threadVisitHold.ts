import { createContext } from 'react';

export const ThreadVisitHold = createContext<Set<string> | null>(null);
