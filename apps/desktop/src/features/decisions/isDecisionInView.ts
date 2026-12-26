type Box = Readonly<{
  top: number;
  bottom: number;
}>;

type Params = {
  readonly card: Box;
  readonly view: Box;
};

const TOP_SLACK_PX = 48;
const END_SLACK_PX = 16;

export const isDecisionInView = ({ card, view }: Params): boolean => {
  const isEndShown = card.bottom - END_SLACK_PX <= view.bottom;
  if (card.top + TOP_SLACK_PX >= view.top) {
    return isEndShown;
  }
  const isTallerThanView = card.bottom - card.top > view.bottom - view.top - TOP_SLACK_PX;
  return isTallerThanView && isEndShown && card.bottom >= view.top + TOP_SLACK_PX * 2;
};
