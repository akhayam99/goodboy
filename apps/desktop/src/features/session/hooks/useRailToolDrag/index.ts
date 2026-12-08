import type { PointerEvent } from 'react';
import type { SessionId } from '@goodboy/types';
import { useDockIntake } from '@goodboy/ui';
import { dropRailTool } from '../../components/SessionTools/dropRailTool';
import type { RailToolId } from '../../components/SessionTools/sessionTools';

type Params = {
  readonly sessionId: SessionId | null;
};

type StartParams = {
  readonly event: PointerEvent<HTMLElement>;
  readonly pane: RailToolId;
  readonly title: string;
};

type RailToolDrag = {
  readonly start: (params: StartParams) => void;
};

export const useRailToolDrag = ({ sessionId }: Params): RailToolDrag | null => {
  const intake = useDockIntake();
  if (intake === null) {
    return null;
  }
  return {
    start: ({ event, pane, title }) => {
      if (event.button !== 0) {
        return;
      }
      intake.start({
        event,
        intake: {
          key: pane,
          title,
          isOpen: false,
          onDrop: ({ target }) => dropRailTool({ pane, sessionId, target }),
        },
      });
    },
  };
};
