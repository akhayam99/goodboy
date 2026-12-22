import type { CanDropParams, DockRect } from './dockDropZonesOf';
import type { DockGhostPlace } from './dockGhostOf';

export type DockLanding = {
  readonly isFitting: boolean;
  readonly rect: DockRect | null;
  readonly places?: ReadonlyArray<DockGhostPlace>;
};

type LandingParams = Pick<CanDropParams, 'columns'> &
  Partial<Pick<CanDropParams, 'groups'>> & {
    readonly key: string;
  };

export type DockLandingInput = Pick<CanDropParams, 'columns' | 'groups'> & {
  readonly key: string;
};

type Probe = (params: DockLandingInput) => DockLanding;

type ProbeParams = {
  readonly probe: Probe;
};

const UNKNOWN: DockLanding = { isFitting: true, rect: null };

let current: Probe | null = null;

export const dockLandingProbe = {
  publish: ({ probe }: ProbeParams): (() => void) => {
    current = probe;
    return () => {
      if (current === probe) {
        current = null;
      }
    };
  },
  landingOf: ({ columns, groups = {}, key }: LandingParams): DockLanding =>
    current === null ? UNKNOWN : current({ columns, groups, key }),
};
