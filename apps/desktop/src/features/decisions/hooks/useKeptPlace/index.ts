import { useContext, useEffect, useRef } from 'react';
import { DecisionListContext } from '../../decisionListContext';

type Params = {
  readonly isShown: boolean;
};

export const useKeptPlace = ({ isShown }: Params): boolean => {
  const isAskOpen = (useContext(DecisionListContext)?.count ?? 0) > 0;
  const hadPlace = useRef(false);
  const isKept = !isShown && isAskOpen && hadPlace.current;
  useEffect(() => {
    hadPlace.current = isShown || isKept;
  }, [isKept, isShown]);
  return isKept;
};
