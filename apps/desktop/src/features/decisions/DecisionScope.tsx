import type { ReactNode } from 'react';
import type { DecisionDesk } from './decisionDesk';
import { DecisionDeskContext } from './decisionDeskContext';
import { DecisionListContext, type DecisionList } from './decisionListContext';

type Props = {
  readonly desk: DecisionDesk;
  readonly list: DecisionList;
  readonly children: ReactNode;
};

export const DecisionScope = ({ desk, list, children }: Props) => (
  <DecisionDeskContext.Provider value={desk}>
    <DecisionListContext.Provider value={list}>{children}</DecisionListContext.Provider>
  </DecisionDeskContext.Provider>
);
