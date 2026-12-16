import type { DockDragSource } from './dockDragContext';
import { dropLiveStore } from './dropRoom/dropLiveStore';

const NOTE_MS = 4000;

export const DOCK_RESTORE_SOURCE: DockDragSource = {
  isKeyboardOnly: true,
  onStart: () => undefined,
  onLift: () => dropLiveStore.say({ text: 'Restore to move this panel', ms: NOTE_MS }),
};
