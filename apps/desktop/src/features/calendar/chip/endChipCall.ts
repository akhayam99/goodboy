import type { WorkspaceId } from '@goodboy/types';
import { useCallQuietStore } from '../../notifications/away/callQuietStore';
import { applyChipInput } from './applyChipInput';
import type { ChipCall } from './callChipTypes';
import { releaseHeldNotices } from './releaseHeldNotices';

type Params = {
  readonly call: ChipCall;
  readonly workspaceId: WorkspaceId | null;
  readonly now: number;
};

export const endChipCall = async ({ call, workspaceId, now }: Params): Promise<void> => {
  const held = useCallQuietStore.getState().endQuiet({ eventId: call.id });
  applyChipInput({ input: { kind: 'ended', call }, now });
  await releaseHeldNotices({ held, workspaceId });
};
