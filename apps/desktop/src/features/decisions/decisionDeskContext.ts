import { createContext } from 'react';
import type { DecisionDesk } from './decisionDesk';

export const DecisionDeskContext = createContext<DecisionDesk | null>(null);
