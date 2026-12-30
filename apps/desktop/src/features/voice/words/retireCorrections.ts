import { correctionWatches } from './correctionWatches';

type Params = {
  readonly element: HTMLElement;
};

export const retireCorrections = ({ element }: Params): void => {
  const watch = correctionWatches.get(element);
  if (watch !== undefined) {
    watch.tracks = [];
  }
};
