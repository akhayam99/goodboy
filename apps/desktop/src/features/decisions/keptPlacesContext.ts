import { createContext } from 'react';

export const KeptPlacesContext = createContext<Set<string> | null>(null);
