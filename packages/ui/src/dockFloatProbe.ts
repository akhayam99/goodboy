import type { DockGridCell } from './dockGridSpec';

export type DockFloatCell = Pick<DockGridCell, 'key' | 'sizing' | 'savedWidth' | 'rowMin'>;

export type DockFloatParams = {
  readonly columns: ReadonlyArray<ReadonlyArray<DockFloatCell>>;
};

type Probe = (params: DockFloatParams) => boolean;

type ProbeParams = {
  readonly probe: Probe;
};

let current: Probe | null = null;

export const dockFloatProbe = {
  publish: ({ probe }: ProbeParams): (() => void) => {
    current = probe;
    return () => {
      if (current === probe) {
        current = null;
      }
    };
  },
  floats: ({ columns }: DockFloatParams): boolean => current !== null && current({ columns }),
};
