import { brandId, type ContextSlot, type IsoDateTime } from '@goodboy/types';

export const STANDING_SLOT = 'standing';

export type Standing = {
  readonly text: string;
  readonly at: IsoDateTime;
};

type Params = {
  readonly slots: ReadonlyArray<ContextSlot>;
};

type ReadParams = {
  readonly value: string;
};

const storedJsonOf = ({ value }: ReadParams): unknown => {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
};

export const standingOf = ({ slots }: Params): Standing | null => {
  const slot = slots.find((candidate) => candidate.key === STANDING_SLOT);
  const read = slot === undefined ? null : storedJsonOf({ value: slot.value });
  if (typeof read !== 'object' || read === null || !('text' in read) || !('at' in read)) {
    return null;
  }
  const { text, at } = read;
  if (typeof text !== 'string' || text === '' || typeof at !== 'string') {
    return null;
  }
  return Number.isNaN(Date.parse(at)) ? null : { text, at: brandId<IsoDateTime>({ value: at }) };
};
