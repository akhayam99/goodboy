import type { WeightColumn } from './weightColumnsOf';

type Params = {
  readonly column: Pick<WeightColumn, 'onCount' | 'roomCount' | 'backupCount'>;
};

export const roomLineOf = ({ column }: Params): string => {
  if (column.onCount === 0) {
    return 'No model is on';
  }
  const room = `${column.roomCount} of ${column.onCount} on have room`;
  return column.backupCount === 0 ? room : `${room}, ${column.backupCount} backup`;
};
