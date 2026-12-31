import { useAppStore } from '../../../store';
import { teamThreadKeyOf } from '../../../store/slices/team/teamThreadKeyOf';
import type { TeamThreadParams } from '../../../store/slices/team/types';
import type { TeamChatTurn } from '../work/teamChatTypes';

type Params = TeamThreadParams & { readonly turnId: string };

export const lookTurnOf = ({ turnId, ...chat }: Params): TeamChatTurn | null =>
  useAppStore.getState().teamChats[teamThreadKeyOf(chat)]?.find(({ id }) => id === turnId) ?? null;
