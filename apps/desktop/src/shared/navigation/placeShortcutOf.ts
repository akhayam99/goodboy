import { PLACE_SHORTCUT_IDS } from '../keyboard/placeShortcuts';
import type { ShortcutId } from '../keyboard/registry';
import { CHORD_PLACE_ORDER, type RailPlaceId } from './destinations';

type Params = {
  readonly id: RailPlaceId;
};

const ORDER: ReadonlyArray<RailPlaceId> = CHORD_PLACE_ORDER;

export const placeShortcutOf = ({ id }: Params): ShortcutId | undefined => {
  const position = ORDER.indexOf(id);
  return position === -1 ? undefined : PLACE_SHORTCUT_IDS[position];
};
