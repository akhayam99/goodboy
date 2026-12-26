import { useContext } from 'react';
import { BranchListContext, type BranchListContextValue } from '../BranchListContext';

export const useBranchListContext = (): BranchListContextValue => {
  const value = useContext(BranchListContext);
  if (value === null) {
    throw new Error('A branch row needs its list.');
  }
  return value;
};
