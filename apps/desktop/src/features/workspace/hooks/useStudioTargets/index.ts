import { useWindowTargets } from '../../../../shared/hooks/useWindowTargets';
import { useAppStore } from '../../../../store';
import type { StudioTarget } from '../../studioTarget/studioTarget';
import { studioTargetChannel } from '../../studioTarget/studioTargetChannel';

type LandParams = {
  readonly target: StudioTarget;
};

const land = async ({ target: { studio } }: LandParams): Promise<void> =>
  useAppStore.getState().navigate({ studio });

export const useStudioTargets = (): void =>
  useWindowTargets({
    channel: studioTargetChannel,
    land,
    failedTitle: "Couldn't open this notification",
  });
