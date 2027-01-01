import { useContext, useLayoutEffect, useState } from 'react';
import { DecisionListContext } from '../../decisionListContext';
import { KeptPlacesContext } from '../../keptPlacesContext';

type Params = {
  readonly place: string;
  readonly isShown: boolean;
};

export const useKeptPlace = ({ place, isShown }: Params): boolean => {
  const isAskOpen = (useContext(DecisionListContext)?.count ?? 0) > 0;
  const [ownPlaces] = useState(() => new Set<string>());
  const places = useContext(KeptPlacesContext) ?? ownPlaces;
  const isKept = !isShown && isAskOpen && places.has(place);
  const hasPlace = isShown || isKept;
  useLayoutEffect(() => {
    if (!hasPlace) {
      return;
    }
    places.add(place);
    return () => {
      places.delete(place);
    };
  }, [hasPlace, place, places]);
  return isKept;
};
