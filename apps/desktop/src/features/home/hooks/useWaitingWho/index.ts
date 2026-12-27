import { useAppStore } from '../../../../store';
import { waitingWhoOf } from '../../model/waitingWhoOf';
import type { WaitingItem } from '../../model/waitingOf';

type Params = {
  readonly item: WaitingItem;
};

export const useWaitingWho = ({ item }: Params): string =>
  useAppStore((state) => waitingWhoOf({ state, item }));
