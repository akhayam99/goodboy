import type { CardView } from './cardViewOf';
import type { PillView } from './pillViewOf';
import { unloadedTextOf } from './unloadedTextOf';

type Params = {
  readonly view: PillView;
  readonly card: CardView;
};

type CardParams = {
  readonly card: CardView;
};

const cardTextOf = ({ card }: CardParams): string => {
  if (card.kind === 'live' && card.note !== undefined) {
    return card.note;
  }
  if (card.kind === 'listening' || card.kind === 'live') {
    return 'Listening';
  }
  if (card.kind === 'working') {
    return card.doing ?? 'Working';
  }
  if (card.kind === 'question' || card.kind === 'confirm' || card.kind === 'consent') {
    return card.sentence;
  }
  if (card.kind === 'done' || card.kind === 'unheard' || card.kind === 'notice') {
    return card.line;
  }
  if (card.kind === 'answer') {
    return card.markdown;
  }
  if (card.kind === 'failed') {
    return card.reason;
  }
  return '';
};

export const floatAnnouncementOf = ({ view, card }: Params): string => {
  if (card.kind !== 'none') {
    return cardTextOf({ card });
  }
  if (view.kind === 'listening') {
    return 'Listening';
  }
  if (view.kind === 'dictating') {
    return `Dictating into ${view.name}`;
  }
  if (view.kind === 'working') {
    return 'Working';
  }
  if (view.kind === 'unloaded') {
    return unloadedTextOf({ said: view.said });
  }
  return '';
};
