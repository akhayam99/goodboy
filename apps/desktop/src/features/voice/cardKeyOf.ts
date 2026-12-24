import type { CardView } from './cardViewOf';

type Params = {
  readonly view: CardView;
};

export const cardKeyOf = ({ view }: Params): string => {
  if (view.kind === 'none' || view.kind === 'listening') {
    return view.kind;
  }
  if (view.kind === 'live' || view.kind === 'working') {
    return `${view.kind}:${view.said}`;
  }
  if (view.kind === 'question' || view.kind === 'confirm') {
    return `${view.kind}:${view.id}:${view.stepIndex}:${view.sentence}`;
  }
  return `${view.kind}:${view.id}`;
};
