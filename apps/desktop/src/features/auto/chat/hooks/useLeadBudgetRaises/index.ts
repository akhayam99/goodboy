import { useCallback, useState } from 'react';
import type { AutoTreeId } from '@goodboy/types';
import type { LeadBudgetRaised } from '../../LeadBudgetRaiseForm';
import type { LeadBudgetRaise } from '../../leadBudgetInsertionsOf';

type Params = {
  readonly treeId: AutoTreeId | null;
};

export type LeadBudgetRaises = Readonly<{
  raises: ReadonlyArray<LeadBudgetRaise>;
  onRaised: (params: LeadBudgetRaised) => void;
}>;

export const useLeadBudgetRaises = ({ treeId }: Params): LeadBudgetRaises => {
  const [raises, setRaises] = useState<ReadonlyArray<LeadBudgetRaise>>([]);
  const onRaised = useCallback(
    ({ capUsd }: LeadBudgetRaised): void => {
      if (treeId === null) {
        return;
      }
      setRaises((current) => [...current, { treeId, capUsd, atMs: Date.now() }]);
    },
    [treeId],
  );
  return { raises, onRaised };
};
