import { destinationOf } from '../../../shared/navigation/destinationOf';
import {
  PLACE_ORDER,
  type DestinationId,
  type RailPlaceId,
} from '../../../shared/navigation/destinations';
import { placeShortcutOf } from '../../../shared/navigation/placeShortcutOf';
import { offeredOnly } from '../../../shared/platform/offeredOnly';
import { destinationPaletteKeyOf } from '../destinationPaletteKeyOf';
import { footDestinationEntryOf } from '../footDestinationEntryOf';
import { runDestination } from '../runDestination';
import type { PaletteEntry } from '../types';

type Params = {
  readonly hasWorkspace: boolean;
};

type RowParams = {
  readonly id: DestinationId;
  readonly kind: 'goto' | 'page';
};

const DOCK_IDS = [
  'terminal',
  'browser',
  'monitoring',
] as const satisfies ReadonlyArray<DestinationId>;

const TYPED_ONLY_IDS = ['notes', 'notifications'] as const satisfies ReadonlyArray<DestinationId>;

const ORDER: ReadonlyArray<RailPlaceId> = PLACE_ORDER;

type PlaceParams = {
  readonly id: Exclude<RailPlaceId, 'help'>;
};

const goToRowOf = ({ id, kind }: RowParams): PaletteEntry => {
  const destination = destinationOf({ id });
  const shortcut = placeShortcutOf({ id }) ?? destination.shortcutId;
  return {
    key: destinationPaletteKeyOf({ id }),
    label: destination.paletteLabel ?? destination.label,
    ...(destination.aliases.length > 0 && { secondary: destination.aliases }),
    kind,
    group: null,
    icon: destination.icon,
    ...(shortcut !== undefined && { shortcut }),
    run: () => runDestination({ id }),
  };
};

const placeRowOf = ({ id }: PlaceParams): PaletteEntry =>
  id === 'settings' ? footDestinationEntryOf({ id }) : goToRowOf({ id, kind: 'goto' });

export const goToEntries = ({ hasWorkspace }: Params): ReadonlyArray<PaletteEntry> => {
  if (!hasWorkspace) {
    return [footDestinationEntryOf({ id: 'settings' })];
  }
  return [
    ...ORDER.flatMap((id) => (id === 'help' ? [] : [placeRowOf({ id })])),
    ...offeredOnly({ entries: DOCK_IDS.map((id) => destinationOf({ id })) }).map(({ id }) =>
      goToRowOf({ id, kind: 'goto' }),
    ),
    ...TYPED_ONLY_IDS.map((id) => goToRowOf({ id, kind: 'page' })),
  ];
};
