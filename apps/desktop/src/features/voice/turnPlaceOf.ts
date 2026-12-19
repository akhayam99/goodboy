import type { VoiceTurnPlace } from '@goodboy/types';
import type { AppStore } from '../../store/store';
import { placeLabelOf } from './placeLabelOf';
import { placeRefOf } from './placeRefOf';

type Params = {
  readonly state: AppStore;
  readonly focus?: VoiceTurnPlace['refs'];
};

export const turnPlaceOf = ({ state, focus = [] }: Params): VoiceTurnPlace => {
  const ref = placeRefOf({ state });
  const refs = focus.length > 0 ? focus : ref === null ? [] : [ref];
  return { label: placeLabelOf({ state }), refs };
};
