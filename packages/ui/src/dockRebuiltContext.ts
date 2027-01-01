import { createContext, type RefObject } from 'react';

export const DockRebuiltContext = createContext<RefObject<boolean> | null>(null);
