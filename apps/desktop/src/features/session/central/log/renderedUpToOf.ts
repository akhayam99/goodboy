import type { IsoDateTime } from '@goodboy/types';
import type { SpineItem } from '../../timeline/sessionSpineTypes';
import { shownFinishesOf } from './shownFinishesOf';

type Params = {
  readonly items: ReadonlyArray<SpineItem>;
};

export const renderedUpToOf = ({ items }: Params): IsoDateTime | null =>
  [...shownFinishesOf({ items }).values()].reduce<IsoDateTime | null>(
    (newest, finishedAt) => (newest === null || finishedAt > newest ? finishedAt : newest),
    null,
  );
