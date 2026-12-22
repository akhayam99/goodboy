import type { CanDropParams, DockRect } from './dockDropZonesOf';
import type { ShellFrameDock } from './shellFrameOf';

export type DockFrameParams = {
  readonly pageMinWidth?: number;
  readonly layout?: Pick<CanDropParams, 'columns' | 'groups'>;
  readonly without?: string;
};

export type DockFrameAnswer = {
  readonly grid: DockRect;
  readonly now: ShellFrameDock;
  readonly next: ShellFrameDock;
};

type Probe = (params: DockFrameParams) => DockFrameAnswer | null;

type ProbeParams = {
  readonly probe: Probe;
};

let current: Probe | null = null;

export const dockFrameProbe = {
  publish: ({ probe }: ProbeParams): (() => void) => {
    current = probe;
    return () => {
      if (current === probe) {
        current = null;
      }
    };
  },
  frameOf: ({ pageMinWidth, layout, without }: DockFrameParams): DockFrameAnswer | null =>
    current === null ? null : current({ pageMinWidth, layout, without }),
};
