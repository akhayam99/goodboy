import type { AppStore } from '../../../store/store';
import { correctedWordsOf } from './correctedWordsOf';
import { correctionWatches } from './correctionWatches';
import { everydayWordsOf } from './everydayWordsOf';

type Params = {
  readonly element: HTMLElement;
  readonly getState: () => AppStore;
};

export const settleCorrections = ({ element, getState }: Params): void => {
  const watch = correctionWatches.get(element);
  if (watch === undefined || watch.stopWaiting === null) {
    return;
  }
  watch.stopWaiting();
  watch.stopWaiting = null;
  const words = watch.tracks.flatMap(({ finished, counted }) => {
    const { value, span, heard, language } = finished;
    const fresh = correctedWordsOf({
      value,
      span,
      heard,
      left: watch.text,
      language,
      everyday: everydayWordsOf(),
    }).filter((word) => !counted.has(word));
    for (const word of fresh) {
      counted.add(word);
    }
    return fresh;
  });
  if (words.length > 0) {
    void getState().noteVoiceCorrections({ words, field: element });
  }
};
