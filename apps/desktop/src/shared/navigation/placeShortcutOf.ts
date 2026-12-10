import { PLACE_SHORTCUT_IDS } from '../keyboard/placeShortcuts';
import type { ShortcutId } from '../keyboard/registry';
import { PLACE_ORDER, type RailPlaceId } from './destinations';

type Params = {
  readonly id: RailPlaceId;
};

const ORDER: ReadonlyArray<RailPlaceId> = PLACE_ORDER;

export const placeShortcutOf = ({ id }: Params): ShortcutId | undefined =>
  PLACE_SHORTCUT_IDS[ORDER.indexOf(id)];
