import type { ReminderId } from '@goodboy/types';

type Params = {
  readonly entryId: ReminderId;
};

export const captureLineObjectKey = ({ entryId }: Params): string => `captureLine:${entryId}`;
