import { isRecord } from '@goodboy/types/helpers';
import { STORAGE_KEYS, persistedPref } from '../../shared/lib/storage-keys';

export type BrowserToolsSide = 'bottom' | 'right';

export type BrowserToolsPlace = {
  readonly side: BrowserToolsSide;
  readonly height: number;
  readonly width: number;
};

type Places = { readonly pane: BrowserToolsPlace };

type WriteParams = {
  readonly place: BrowserToolsPlace;
};

type PlaceParams = {
  readonly raw: unknown;
  readonly fallback: BrowserToolsPlace;
};

type SizeParams = {
  readonly value: unknown;
};

type ParserParams = {
  readonly fallback: Places;
};

const FIRST_PLACES = {
  pane: { side: 'bottom', height: 210, width: 360 },
} as const satisfies Places;

const dockSizeOf = ({ value }: SizeParams): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;

const dockPlaceOf = ({ raw, fallback }: PlaceParams): BrowserToolsPlace => {
  if (!isRecord(raw)) {
    return fallback;
  }
  const side = raw['side'];
  const height = dockSizeOf({ value: raw['height'] });
  const width = dockSizeOf({ value: raw['width'] });
  if ((side !== 'bottom' && side !== 'right') || height === null || width === null) {
    return fallback;
  }
  return { side, height, width };
};

const placesParser =
  ({ fallback }: ParserParams) =>
  (raw: string): Places | undefined => {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) {
      return undefined;
    }
    return {
      pane: dockPlaceOf({ raw: parsed['pane'], fallback: fallback.pane }),
    };
  };

const pref = persistedPref<Places>({
  key: STORAGE_KEYS.browserToolsDock,
  fallback: FIRST_PLACES,
  parse: placesParser({ fallback: FIRST_PLACES }),
});

export const browserToolsDockPref = {
  read: (): BrowserToolsPlace => pref.read().pane,
  write: ({ place }: WriteParams): void => pref.write({ pane: place }),
};
