import { isRecord } from '@goodboy/types/helpers';
import { STORED_DOCK_GRID_VERSION } from './STORED_DOCK_GRID_VERSION';

type Params = {
  readonly raw: string;
};

export const isRetiredStoredDockGrid = ({ raw }: Params): boolean => {
  let value: unknown = null;
  try {
    value = JSON.parse(raw);
  } catch {
    return false;
  }
  return (
    isRecord(value) && typeof value.version === 'number' && value.version < STORED_DOCK_GRID_VERSION
  );
};
