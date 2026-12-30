import type { MailEntry } from '../../view/mailEntryTypes';

export type MailPlace = {
  readonly key: string;
  readonly index: number;
  readonly isLeaving: boolean;
};

type Params = {
  readonly entries: ReadonlyArray<MailEntry>;
  readonly place: MailPlace | null;
  readonly openKey: string | null;
};

export const mailPlaceOf = ({ entries, place, openKey }: Params): MailPlace | null => {
  const key = openKey ?? place?.key ?? null;
  if (key === null) {
    return null;
  }
  const isSame = place !== null && place.key === key;
  const index = entries.findIndex((entry) => entry.key === key);
  if (index >= 0) {
    return isSame && place.index === index
      ? place
      : { key, index, isLeaving: isSame && place.isLeaving };
  }
  if (openKey !== null) {
    return isSame ? place : { key, index, isLeaving: false };
  }
  if (place === null || !place.isLeaving) {
    return null;
  }
  const at = Math.min(place.index, entries.length - 1);
  const next = entries[at];
  return next === undefined ? null : { key: next.key, index: at, isLeaving: false };
};
