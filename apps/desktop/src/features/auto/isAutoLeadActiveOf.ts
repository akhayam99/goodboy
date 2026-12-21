import type { AutoPhase } from '@goodboy/db';

const ACTIVE_PHASES: ReadonlySet<AutoPhase> = new Set<AutoPhase>([
  'deciding',
  'delegating',
  'waiting',
  'merging',
]);

type Params = {
  readonly phase: AutoPhase;
};

export const isAutoLeadActiveOf = ({ phase }: Params): boolean => ACTIVE_PHASES.has(phase);
