import { createContext } from 'react';
import type { MountId } from '@goodboy/types';
import type { PushFixPlace } from '../../../store/slices/history/pushFix/pushFixPlaceOf';

type PushFixPage = {
  readonly place: PushFixPlace;
  readonly mountId: MountId | null;
};

export const PushFixPageContext = createContext<PushFixPage | null>(null);
