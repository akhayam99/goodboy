import type { PointerEvent } from 'react';
import { useDockIntake } from '@goodboy/ui';
import type { DockCardTool } from '../../dockCards/dockCardTool';
import { isDockCardOpen, openDockCard } from '../../dockCards/openDockCard';

type Params = {
  readonly title: string;
  readonly tool: DockCardTool | null;
};

type StartParams = {
  readonly event: PointerEvent<HTMLElement>;
};

type DockCardDrag = {
  readonly start: (params: StartParams) => void;
};

const CONTROL =
  'button, a, input, textarea, select, [role="button"], [role="link"], [role="menuitem"]';

const HANDLE = '[data-card-handle]';

type PressParams = {
  readonly target: EventTarget;
};

const isOnHandleOrText = ({ target }: PressParams): boolean => {
  if (!(target instanceof Element)) {
    return false;
  }
  const control = target.closest(CONTROL);
  return control === null || control.matches(HANDLE);
};

export const useDockCardDrag = ({ title, tool }: Params): DockCardDrag | null => {
  const intake = useDockIntake();
  if (intake === null || tool === null) {
    return null;
  }
  return {
    start: ({ event }) => {
      if (!isOnHandleOrText({ target: event.target })) {
        return;
      }
      intake.start({
        event,
        intake: {
          key: tool.kind,
          title,
          isOpen: isDockCardOpen({ tool }),
          onDrop: ({ target }) => openDockCard({ tool, target }),
        },
      });
    },
  };
};
