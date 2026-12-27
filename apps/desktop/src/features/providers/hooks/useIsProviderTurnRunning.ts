import type { ProviderId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { isProviderTurnRunning } from '../isProviderTurnRunning';

type Params = {
  readonly providerId: ProviderId;
};

export const useIsProviderTurnRunning = ({ providerId }: Params): boolean =>
  useAppStore((state) => isProviderTurnRunning({ state, providerId }));
