import { useEffect, type RefObject } from 'react';
import type { FocusRequest } from '../FocusRequest';

type Params = {
  readonly focusRoot: RefObject<HTMLElement | null> | undefined;
  readonly isConnected: boolean;
  readonly focusRequest: FocusRequest;
};

type PickedParams = {
  readonly root: HTMLElement | null;
  readonly group: FocusRequest['group'];
};

const pickedIn = ({ root, group }: PickedParams): HTMLButtonElement | null =>
  root?.querySelector<HTMLButtonElement>(
    `[role="group"][aria-label="${group}"] button[aria-pressed="true"]`,
  ) ?? null;

export const useFocusPickedChip = ({ focusRoot, isConnected, focusRequest }: Params): void => {
  useEffect(() => {
    if (focusRoot == null || !isConnected) {
      return;
    }
    const root = focusRoot.current;
    const model = pickedIn({ root, group: 'Model' });
    const effort = focusRequest.group === 'Effort' ? pickedIn({ root, group: 'Effort' }) : null;
    (effort ?? model)?.focus();
  }, [focusRoot, isConnected, focusRequest]);
};
