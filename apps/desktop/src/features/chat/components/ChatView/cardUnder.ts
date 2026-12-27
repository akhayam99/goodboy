const CARD_SELECTOR = '[data-decision]';

type Params = {
  readonly scroller: HTMLElement;
  readonly turn: HTMLElement;
};

export const cardUnder = ({ scroller, turn }: Params): HTMLElement | null => {
  const turnTop = turn.getBoundingClientRect().top;
  return (
    [...scroller.querySelectorAll<HTMLElement>(CARD_SELECTOR)].find(
      (each) => each.getBoundingClientRect().top >= turnTop,
    ) ?? null
  );
};
