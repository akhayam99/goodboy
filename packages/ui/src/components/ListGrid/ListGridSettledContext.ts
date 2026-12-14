import { createContext, type RefObject } from 'react';

export const ListGridSettledContext = createContext<RefObject<boolean>>({ current: false });
