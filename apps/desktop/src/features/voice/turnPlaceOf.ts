import type { VoiceTurnPlace } from '@goodboy/types';
import type { AppStore } from '../../store/store';
import { placeLabelOf } from './placeLabelOf';
import { placeRefOf } from './placeRefOf';

type Params = {
  readonly state: AppStore;
};

export const turnPlaceOf = ({ state }: Params): VoiceTurnPlace => {
  const ref = placeRefOf({ state });
  return { label: placeLabelOf({ state }), refs: ref === null ? [] : [ref] };
};
