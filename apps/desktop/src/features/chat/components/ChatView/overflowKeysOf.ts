type Params = {
  readonly scroller: HTMLElement;
  readonly answers: ReadonlyArray<HTMLElement>;
};

export const overflowKeysOf = ({ scroller, answers }: Params): ReadonlyArray<string> => {
  const viewportBottom = scroller.getBoundingClientRect().bottom;
  return answers
    .filter((answer) => answer.getBoundingClientRect().bottom > viewportBottom)
    .map((answer) => answer.dataset['revealAnswer'] ?? '')
    .filter((key) => key !== '');
};
