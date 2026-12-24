import type { AgentId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { currentStack } from '../../../store/slices/navigation/currentStack';
import { PLACE_ROWS } from '../../../store/slices/navigation/placeRows';

type RememberParams = {
  readonly agentId: AgentId;
};

type Params = Record<never, never>;

const returnRowsOf = ({}: Params): Readonly<Record<string, string>> => {
  const stack = currentStack(useAppStore.getState());
  return stack.entries[stack.index]?.focus.returnRows ?? {};
};

export const leadCard = {
  read: ({}: Params): string | null => returnRowsOf({})[PLACE_ROWS.leadCard] ?? null,
  remember: ({ agentId }: RememberParams): void => {
    useAppStore.getState().amendFocus({
      patch: { returnRows: { ...returnRowsOf({}), [PLACE_ROWS.leadCard]: agentId } },
    });
  },
  forget: ({}: Params): void => {
    const { [PLACE_ROWS.leadCard]: _card, ...rest } = returnRowsOf({});
    useAppStore.getState().amendFocus({ patch: { returnRows: rest } });
  },
} as const;
