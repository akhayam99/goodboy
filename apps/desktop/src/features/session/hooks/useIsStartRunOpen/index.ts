import { useAppStore } from '../../../../store';
import { stackKey } from '../../../../store/slices/navigation/currentStack';
import { PLACE_ROWS } from '../../../../store/slices/navigation/placeRows';

export const useIsStartRunOpen = (): boolean =>
  useAppStore((state) => {
    const stack = state.navigation[stackKey(state)];
    return stack?.entries[stack.index]?.focus.returnRows?.[PLACE_ROWS.runsStart] === 'open';
  });
