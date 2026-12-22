import { brandId, type IsoDateTime } from '@goodboy/types';

type Params = {
  readonly day: number;
};

export const workDayAt = ({ day }: Params): IsoDateTime =>
  brandId<IsoDateTime>({ value: new Date(Date.UTC(2026, 11, day, 9, 0)).toISOString() });
