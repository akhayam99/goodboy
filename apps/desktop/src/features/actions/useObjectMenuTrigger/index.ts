import { useCallback, useContext, type KeyboardEvent, type MouseEvent } from 'react';
import { isMenuKey } from '../../../shared/keyboard/isMenuKey';
import { keepsNativeMenu } from '../../../shared/utils/keepsNativeMenu';
import { ObjectMenuContext } from '../components/ObjectMenuProvider/objectMenuContext';
import type { RelatedMenu } from '../relatedMenu';
import type { ActionViewing, ObjectMenuTrigger, ObjectTarget } from '../types';

type Params = {
  readonly target: ObjectTarget | null;
  readonly anchorKey?: string | null;
  readonly onBeforeOpen?: () => ObjectTarget | null;
  readonly viewing?: ActionViewing | null;
  readonly related?: RelatedMenu | null;
};

const KEYBOARD_INSET = 8;

export const useObjectMenuTrigger = ({
  target,
  anchorKey = null,
  onBeforeOpen,
  viewing = null,
  related = null,
}: Params): ObjectMenuTrigger => {
  const context = useContext(ObjectMenuContext);

  const openAt = useCallback(
    ({
      point,
      opener,
    }: {
      readonly point: { x: number; y: number };
      readonly opener: HTMLElement;
    }) => {
      if (context === null) {
        return false;
      }
      const resolved = onBeforeOpen === undefined ? target : onBeforeOpen();
      if (resolved === null) {
        return false;
      }
      context.open({ target: resolved, point, anchorKey, opener, viewing, related });
      return true;
    },
    [anchorKey, context, onBeforeOpen, related, target, viewing],
  );

  const onContextMenu = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      if (event.defaultPrevented) {
        return;
      }
      if (keepsNativeMenu({ target: event.target, selection: null })) {
        return;
      }
      if (openAt({ point: { x: event.clientX, y: event.clientY }, opener: event.currentTarget })) {
        event.preventDefault();
      }
    },
    [openAt],
  );

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      if (event.defaultPrevented || !isMenuKey({ event })) {
        return;
      }
      const rect = event.currentTarget.getBoundingClientRect();
      if (
        openAt({
          point: { x: rect.left + KEYBOARD_INSET, y: rect.bottom },
          opener: event.currentTarget,
        })
      ) {
        event.preventDefault();
      }
    },
    [openAt],
  );

  return { onContextMenu, onKeyDown };
};
