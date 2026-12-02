import { NAMES } from '../utils/names';
import type { ShortcutEntry } from './registry';

export const PLACE_SHORTCUTS = {
  'place.1': {
    combo: 'ctrl+Digit1',
    offMacCombo: 'ctrl+shift+Digit1',
    label: `Go to ${NAMES.home}`,
    plane: 'app',
    group: 'navigate',
    family: 'place-digit',
  },
  'place.2': {
    combo: 'ctrl+Digit2',
    offMacCombo: 'ctrl+shift+Digit2',
    label: `Go to ${NAMES.board}`,
    plane: 'app',
    group: 'navigate',
    family: 'place-digit',
  },
  'place.3': {
    combo: 'ctrl+Digit3',
    offMacCombo: 'ctrl+shift+Digit3',
    label: `Go to ${NAMES.tasks}`,
    plane: 'app',
    group: 'navigate',
    family: 'place-digit',
  },
  'place.4': {
    combo: 'ctrl+Digit4',
    offMacCombo: 'ctrl+shift+Digit4',
    label: `Go to ${NAMES.chat}`,
    plane: 'app',
    group: 'navigate',
    family: 'place-digit',
  },
  'place.5': {
    combo: 'ctrl+Digit5',
    offMacCombo: 'ctrl+shift+Digit5',
    label: `Go to ${NAMES.calendar}`,
    plane: 'app',
    group: 'navigate',
    family: 'place-digit',
  },
  'place.6': {
    combo: 'ctrl+Digit6',
    offMacCombo: 'ctrl+shift+Digit6',
    label: `Go to ${NAMES.workflows}`,
    plane: 'app',
    group: 'navigate',
    family: 'place-digit',
  },
  'place.7': {
    combo: 'ctrl+Digit7',
    offMacCombo: 'ctrl+shift+Digit7',
    label: `Go to ${NAMES.impact}`,
    plane: 'app',
    group: 'navigate',
    family: 'place-digit',
  },
  'place.8': {
    combo: 'ctrl+Digit8',
    offMacCombo: 'ctrl+shift+Digit8',
    label: `Go to ${NAMES.accounts}`,
    plane: 'app',
    group: 'navigate',
    family: 'place-digit',
  },
  'place.9': {
    combo: 'ctrl+Digit9',
    offMacCombo: 'ctrl+shift+Digit9',
    label: `Go to ${NAMES.settings}`,
    plane: 'app',
    group: 'navigate',
    family: 'place-digit',
  },
} as const satisfies Record<string, ShortcutEntry>;

export const PLACE_SHORTCUT_IDS = [
  'place.1',
  'place.2',
  'place.3',
  'place.4',
  'place.5',
  'place.6',
  'place.7',
  'place.8',
  'place.9',
] as const satisfies ReadonlyArray<keyof typeof PLACE_SHORTCUTS>;
