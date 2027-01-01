import { appScrollTo } from '@goodboy/ui';

const CARD_SELECTOR = '[data-decision]';
const CONTENT_SELECTOR = '[data-scroll-content]';
const SAME_PLACE_PX = 0.5;

type Place = Readonly<{
  top: number;
  isWhole: boolean;
}>;

type ScrollerParams = {
  readonly scroller: HTMLElement;
};

type KeepParams = ScrollerParams & {
  readonly tail: HTMLElement | null;
  readonly floorPx: number;
};

type PlaceParams = {
  readonly box: DOMRect;
  readonly view: DOMRect;
};

type CutParams = PlaceParams & {
  readonly place: Place;
};

export type CardHold = Readonly<{
  isOn: () => boolean;
  note: (params: ScrollerParams) => void;
  keep: (params: KeepParams) => number | null;
  release: () => void;
}>;

const cardsOf = ({ scroller }: ScrollerParams): ReadonlyMap<string, HTMLElement> =>
  new Map(
    [...scroller.querySelectorAll<HTMLElement>(CARD_SELECTOR)].map((card) => [
      card.dataset['decision'] ?? '',
      card,
    ]),
  );

const isCardSeen = ({ box, view }: PlaceParams): boolean =>
  box.height > 0 && box.bottom > view.top && box.top < view.bottom;

const cardPlaceOf = ({ box, view }: PlaceParams): Place => ({
  top: box.top,
  isWhole: box.top >= view.top && box.bottom <= view.bottom,
});

const cutPxOf = ({ place, box, view }: CutParams): number =>
  place.isWhole && box.height <= view.height
    ? Math.max(0, place.top + box.height - view.bottom)
    : 0;

export const createCardHold = (): CardHold => {
  let places: ReadonlyMap<string, Place> = new Map();

  const note = ({ scroller }: ScrollerParams): void => {
    const view = scroller.getBoundingClientRect();
    const seen = new Map<string, Place>();
    for (const [id, card] of cardsOf({ scroller })) {
      const box = card.getBoundingClientRect();
      if (isCardSeen({ box, view })) {
        seen.set(id, cardPlaceOf({ box, view }));
      }
    }
    places = seen;
  };

  const keep = ({ scroller, tail, floorPx }: KeepParams): number | null => {
    const cards = cardsOf({ scroller });
    const held = [...places].find(([id]) => cards.has(id));
    const card = held === undefined ? undefined : cards.get(held[0]);
    const content = scroller.querySelector(CONTENT_SELECTOR);
    if (held === undefined || card === undefined || content === null) {
      places = new Map();
      return null;
    }
    const [id, place] = held;
    const view = scroller.getBoundingClientRect();
    const box = card.getBoundingClientRect();
    const keptTop = place.top - cutPxOf({ place, box, view });
    const wantedTop = Math.max(0, scroller.scrollTop + box.top - keptTop);
    const contentPx = content.getBoundingClientRect().bottom - view.top + scroller.scrollTop;
    const roomPx = wantedTop + scroller.clientHeight - contentPx;
    const tailPx = roomPx >= 0 ? roomPx : floorPx;
    if (tail !== null) {
      tail.style.height = `${tailPx}px`;
    }
    if (Math.abs(scroller.scrollTop - wantedTop) > SAME_PLACE_PX) {
      appScrollTo({ viewport: scroller, top: wantedTop });
    }
    note({ scroller });
    const now = places.get(id);
    if (now !== undefined && Math.abs(now.top - keptTop) <= SAME_PLACE_PX) {
      places = new Map([...places, [id, { ...now, top: keptTop }]]);
    }
    return Math.max(0, tailPx - floorPx);
  };

  return {
    isOn: () => places.size > 0,
    note,
    keep,
    release: () => {
      places = new Map();
    },
  };
};
