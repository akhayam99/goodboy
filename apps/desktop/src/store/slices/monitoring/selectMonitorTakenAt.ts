import type { AppStore } from '../../store';

type Params = {
  readonly state: Pick<AppStore, 'monitorSnapshot' | 'monitorCheckedAt'>;
};

export const selectMonitorTakenAt = ({ state }: Params): number | null => {
  const taken = state.monitorSnapshot?.takenAt ?? null;
  if (taken === null) {
    return null;
  }
  return Math.max(taken, state.monitorCheckedAt ?? taken);
};
