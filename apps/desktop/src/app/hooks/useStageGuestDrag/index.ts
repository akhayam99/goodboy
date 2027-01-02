import { useMemo } from 'react';
import { useDockIntake, type DockDragSource, type DockIntake } from '@goodboy/ui';
import { dropStageGuest } from '../../components/MainRegion/stage/dropStageGuest';
import { dockToolLabelOf } from '../../../features/session/toolPlaces/dockToolLabelOf';

type Params = {
  readonly toolKey: string;
};

export const useStageGuestDrag = ({ toolKey }: Params): DockDragSource | null => {
  const intake = useDockIntake();
  return useMemo(() => {
    if (intake === null) {
      return null;
    }
    const guest: DockIntake = {
      key: toolKey,
      title: dockToolLabelOf({ key: toolKey }),
      isOpen: false,
      onDrop: ({ target }) => dropStageGuest({ toolKey, target }),
    };
    return {
      onStart: ({ event }) => intake.start({ event, intake: guest }),
      onLift: ({ element }) => intake.lift({ element, intake: guest }),
    };
  }, [intake, toolKey]);
};
