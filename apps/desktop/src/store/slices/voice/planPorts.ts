import type { VoiceFocusRef, WorkspaceId } from '@goodboy/types';
import type { VoicePorts } from '../../../features/commands/voicePorts';

export type PlanRun = {
  readonly ports: VoicePorts;
  readonly isCurrent: () => boolean;
  readonly focus: ReadonlyArray<VoiceFocusRef>;
  readonly workspaceId: WorkspaceId | null;
};

type PlanParams = {
  readonly planId: string;
};

type SaveParams = PlanParams & {
  readonly run: PlanRun;
};

export type PlanPorts = {
  readonly save: (params: SaveParams) => void;
  readonly of: (params: PlanParams) => PlanRun | null;
};

export const createPlanPorts = (): PlanPorts => {
  const runs = new Map<string, PlanRun>();
  return {
    save: ({ planId, run }) => {
      runs.clear();
      runs.set(planId, run);
    },
    of: ({ planId }) => runs.get(planId) ?? null,
  };
};
