import { useState } from 'react';
import { createDecisionDesk, type DecisionDesk } from '../../decisionDesk';

type Params = {
  readonly scope?: string;
};

export const useDecisionDesk = ({ scope = '' }: Params = {}): DecisionDesk => {
  const [desk] = useState(() => createDecisionDesk({ scope }));
  return desk;
};
