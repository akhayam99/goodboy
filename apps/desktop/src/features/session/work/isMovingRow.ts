import type { RunGraphRow } from '../../auto/graph/runGraphTypes';
import { rowConditionOf, type RowCondition } from './rowConditionOf';

type Params = {
  readonly row: RunGraphRow;
};

const MOVING: ReadonlySet<RowCondition> = new Set(['needsYou', 'running', 'waiting']);

export const isMovingRow = ({ row }: Params): boolean => MOVING.has(rowConditionOf({ row }));
