type Params = {
  readonly root: Document;
};

const MOVE_VERBS = '[data-needs-you-rows] [data-move-verb]';
const REVIEW_PLAN = '[data-demo-anchor="plan-review"]';
const LABEL = 'Review plan';

export const reviewPlanAnchorOf = ({ root }: Params): string | null => {
  const button = [...root.querySelectorAll(MOVE_VERBS)].find(
    (verb) => (verb.textContent ?? '').trim() === LABEL,
  );
  if (button === undefined) {
    return null;
  }
  button.setAttribute('data-demo-anchor', 'plan-review');
  return REVIEW_PLAN;
};
