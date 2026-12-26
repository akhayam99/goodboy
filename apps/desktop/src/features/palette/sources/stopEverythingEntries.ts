import { OctagonX } from '@goodboy/ui/icons';
import type { PaletteEntry } from '../types';

type Params = {
  readonly label: string | null;
  readonly workspaceName: string;
  readonly stop: () => Promise<unknown>;
};

export const stopEverythingEntries = ({
  label,
  workspaceName,
  stop,
}: Params): ReadonlyArray<PaletteEntry> =>
  label === null
    ? []
    : [
        {
          key: 'action:stop-everything',
          label: `${label} in ${workspaceName}`,
          secondary: ['Stop everything', 'Stop all agents'],
          kind: 'page',
          group: 'action',
          icon: OctagonX,
          run: () => void stop(),
        },
      ];
