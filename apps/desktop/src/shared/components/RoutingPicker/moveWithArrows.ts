import type { KeyboardEvent } from 'react';

type Orientation = 'horizontal' | 'vertical';

type Params = {
  readonly event: KeyboardEvent<HTMLElement>;
  readonly orientation: Orientation;
};

const PREVIOUS_KEY = { horizontal: 'ArrowLeft', vertical: 'ArrowUp' } satisfies Record<
  Orientation,
  string
>;
const NEXT_KEY = { horizontal: 'ArrowRight', vertical: 'ArrowDown' } satisfies Record<
  Orientation,
  string
>;

export const moveWithArrows = ({ event, orientation }: Params): void => {
  const isNext = event.key === NEXT_KEY[orientation];
  const isPrevious = event.key === PREVIOUS_KEY[orientation];
  if (!isNext && !isPrevious) {
    return;
  }
  const stops = Array.from(
    event.currentTarget.querySelectorAll<HTMLButtonElement>('button[data-roving]'),
  ).filter((stop) => !stop.disabled);
  const index = stops.findIndex((stop) => stop === document.activeElement);
  if (index < 0) {
    return;
  }
  event.preventDefault();
  const target = stops[isNext ? index + 1 : index - 1];
  if (target == null) {
    return;
  }
  target.focus();
  target.click();
};
