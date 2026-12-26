import { OctagonX } from '@goodboy/ui/icons';
import { stopAgentsLabelOf } from '../../session/stopAgentsLabelOf';
import type { PaletteEntry } from '../types';

type Params = {
  readonly count: number;
  readonly workspaceName: string;
  readonly stop: () => Promise<unknown>;
};

export const stopEverythingEntries = ({
  count,
  workspaceName,
  stop,
}: Params): ReadonlyArray<PaletteEntry> =>
  count === 0
    ? []
    : [
        {
          key: 'action:stop-everything',
          label: `${stopAgentsLabelOf({ count })} in ${workspaceName}`,
          secondary: ['Stop everything', 'Stop all agents'],
          kind: 'page',
          group: 'action',
          icon: OctagonX,
          run: () => void stop(),
        },
      ];
