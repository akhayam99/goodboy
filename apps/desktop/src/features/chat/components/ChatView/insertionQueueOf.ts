import type { TranscriptItem } from '../../utils/transcript-items';
import type { TranscriptInsertion } from '../../../../shared/types/transcriptInsertion';

type Params<Insertion extends TranscriptInsertion> = {
  readonly insertions: ReadonlyArray<Insertion>;
};

export type TakeInsertionsParams = {
  readonly beforeMs: number | null;
  readonly item?: TranscriptItem | undefined;
};

type InsertionQueue<Insertion extends TranscriptInsertion> = Readonly<{
  take: (params: TakeInsertionsParams) => ReadonlyArray<Insertion>;
}>;

export const insertionQueueOf = <Insertion extends TranscriptInsertion>({
  insertions,
}: Params<Insertion>): InsertionQueue<Insertion> => {
  const placed = new Set<string>();
  const announced = new Set<string>();
  return {
    take: ({ beforeMs, item }) => {
      const deliveryText = item?.kind === 'auto_delivery' ? item.text : null;
      return insertions.filter((insertion) => {
        const isDue =
          !placed.has(insertion.key) &&
          (beforeMs === null || (insertion.beforeMs !== null && insertion.beforeMs <= beforeMs));
        if (!isDue) {
          return false;
        }
        const isAnnouncedNow =
          deliveryText !== null &&
          !announced.has(insertion.key) &&
          insertion.isAnnouncedIn?.({ text: deliveryText }) === true;
        if (isAnnouncedNow) {
          announced.add(insertion.key);
          return false;
        }
        placed.add(insertion.key);
        return true;
      });
    },
  };
};
