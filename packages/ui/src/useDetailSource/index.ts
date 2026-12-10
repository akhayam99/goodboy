import type { KeyboardEvent, PointerEvent } from 'react';
import type { DockIntake } from '../dockIntake';
import { useDockIntake } from '../useDockIntake';

export type DetailSourceParams = {
  readonly detailKey: string;
  readonly title: string;
  readonly isOpen: () => boolean;
  readonly onDrop: DockIntake['onDrop'];
  readonly isEnabled?: boolean;
};

export type DetailSourceStartParams = {
  readonly event: PointerEvent<HTMLElement>;
};

export type DetailSourceKeyParams = {
  readonly event: KeyboardEvent<HTMLElement>;
};

export type DetailSource = {
  readonly start: (params: DetailSourceStartParams) => void;
  readonly onKeyDown: (params: DetailSourceKeyParams) => void;
};

export const DETAIL_LIFT_SHORTCUT = 'Alt+Enter';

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

export const useDetailSource = ({
  detailKey,
  title,
  isOpen,
  onDrop,
  isEnabled = true,
}: DetailSourceParams): DetailSource | null => {
  const intake = useDockIntake();
  if (intake === null || !isEnabled) {
    return null;
  }
  const intakeOf = (): DockIntake => ({ key: detailKey, title, isOpen: isOpen(), onDrop });
  return {
    start: ({ event }) => {
      if (!isOnHandleOrText({ target: event.target })) {
        return;
      }
      intake.start({ event, intake: intakeOf() });
    },
    onKeyDown: ({ event }) => {
      if (event.key !== 'Enter' || !event.altKey || event.repeat) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      intake.lift({ intake: intakeOf(), element: event.currentTarget });
    },
  };
};
