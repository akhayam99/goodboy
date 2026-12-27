type Params = {
  readonly root: HTMLElement | null;
};

const TURN = '[data-question-turn]';

const FIRST = '[data-answer]';

export const focusAnswer = ({ root }: Params): void => {
  const turn = root?.matches(TURN) === true ? root : root?.querySelector<HTMLElement>(TURN);
  const first = turn?.querySelector<HTMLElement>(FIRST) ?? turn;
  first?.focus({ preventScroll: true });
};
