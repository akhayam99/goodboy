import { useContext, useEffect, useRef } from 'react';
import { CellShortcutContext } from './CellShortcutContext';
import { registerShortcut, type RegistrationOptions } from './dispatcher';
import type { ShortcutId } from './registry';

type Handler = (event: KeyboardEvent) => void | boolean;

export const useShortcut = (
  id: ShortcutId,
  handler: Handler,
  enabled = true,
  options: RegistrationOptions = {},
): void => {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;
  const { canDecline } = options;
  const isCellFocused = useContext(CellShortcutContext);
  const isOn = enabled && isCellFocused;

  useEffect(() => {
    if (!isOn) {
      return;
    }
    return registerShortcut(id, (event) => handlerRef.current(event), {
      ...(canDecline === undefined ? {} : { canDecline }),
    });
  }, [id, isOn, canDecline]);
};
