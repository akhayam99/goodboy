import type { SpineLaneTone } from '@goodboy/ui/run-spine';
import type { RunGraphRow } from '../../../../auto/graph/runGraphTypes';
import { agentToneOf } from '../../../agentKindTone';
import { rowKindOf } from './rowKindOf';

type Params = {
  readonly rows: ReadonlyArray<RunGraphRow>;
};

export const laneTonesOf = ({ rows }: Params): ReadonlyMap<string, SpineLaneTone> => {
  const tones = new Map<string, SpineLaneTone>();
  for (const row of rows) {
    if (row.depth === 0 || row.parentKey === null || tones.has(row.parentKey)) {
      continue;
    }
    tones.set(row.parentKey, agentToneOf({ kind: rowKindOf({ role: row.role }) }));
  }
  return tones;
};
