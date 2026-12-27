import { brandId, type IsoDateTime } from '@goodboy/types';
import { stringField } from './stringField';

type Params = {
  readonly record: Readonly<Record<string, unknown>>;
};

export const lineTimeOf = ({ record }: Params): IsoDateTime | null => {
  const ms = Date.parse(stringField({ record, key: 'timestamp' }) ?? '');
  return Number.isNaN(ms) ? null : brandId<IsoDateTime>({ value: new Date(ms).toISOString() });
};
