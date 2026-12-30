import type { HandleTable } from '@goodboy/core/voice';
import type { VoiceFocusRef, WorkspaceId } from '@goodboy/types';
import type { ResolvedValue } from '../../../features/commands/resolvedArgs';
import type { VoicePorts } from '../../../features/commands/voicePorts';
import type { PrivateReadId } from '../../../features/voice/privateReads/privateReadTypes';

type SettledParams = {
  readonly planId: string;
};

export type PlanRun = {
  readonly ports: VoicePorts;
  readonly isCurrent: () => boolean;
  readonly focus: ReadonlyArray<VoiceFocusRef>;
  readonly workspaceId: WorkspaceId | null;
  readonly threadId?: string | null;
  readonly isTainted?: () => boolean;
  readonly isMemoryTainted?: () => boolean;
  readonly isReadOfOthers?: () => boolean;
  readonly privateReads?: () => ReadonlyArray<PrivateReadId>;
  readonly said?: string;
  readonly isOpenMic?: boolean;
  readonly isHeldKey?: boolean;
  readonly handles?: HandleTable<ResolvedValue>;
  readonly onSettled?: (params: SettledParams) => Promise<void>;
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
