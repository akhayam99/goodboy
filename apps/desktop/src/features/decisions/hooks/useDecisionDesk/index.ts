import { useState } from 'react';
import { createDecisionDesk, type DecisionDesk } from '../../decisionDesk';

export const useDecisionDesk = (): DecisionDesk => {
  const [desk] = useState(createDecisionDesk);
  return desk;
};
