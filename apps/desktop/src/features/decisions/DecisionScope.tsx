import { useState, type ReactNode } from 'react';
import type { DecisionDesk } from './decisionDesk';
import { DecisionDeskContext } from './decisionDeskContext';
import { DecisionListContext, type DecisionList } from './decisionListContext';
import { KeptPlacesContext } from './keptPlacesContext';

type Props = {
  readonly desk: DecisionDesk;
  readonly list: DecisionList;
  readonly children: ReactNode;
};

export const DecisionScope = ({ desk, list, children }: Props) => {
  const [keptPlaces] = useState(() => new Set<string>());
  return (
    <DecisionDeskContext.Provider value={desk}>
      <DecisionListContext.Provider value={list}>
        <KeptPlacesContext.Provider value={keptPlaces}>{children}</KeptPlacesContext.Provider>
      </DecisionListContext.Provider>
    </DecisionDeskContext.Provider>
  );
};
