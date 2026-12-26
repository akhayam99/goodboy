import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { captureLocation } from '../../../../store/slices/navigation/captureLocation';

type Params = {
  readonly sessionId: SessionId;
};

export const useIsOnOverview = ({ sessionId }: Params): boolean =>
  useAppStore((state) => {
    const { place } = captureLocation({ state });
    return (
      place.at === 'session' &&
      place.sessionId === sessionId &&
      place.view.lens === null &&
      place.view.target === null &&
      place.view.agentId === null
    );
  });
