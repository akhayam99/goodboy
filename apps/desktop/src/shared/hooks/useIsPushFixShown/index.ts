import { useContext } from 'react';
import { PushFixPageContext } from './pushFixPageContext';
import type { PushFixPlace } from '../../../store/slices/history/pushFix/pushFixPlaceOf';

type Params = {
  readonly at: PushFixPlace | 'form';
};

export const useIsPushFixShown = ({ at }: Params): boolean => {
  const page = useContext(PushFixPageContext);
  return page === null || page.place === at;
};
