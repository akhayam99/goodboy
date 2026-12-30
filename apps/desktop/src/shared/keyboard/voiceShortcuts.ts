import { NAMES } from '../utils/names';
import type { ShortcutEntry } from './registry';
import { isOffered } from '../platform/isOffered';

const SPOKEN = isOffered({ thing: 'talking' }) ? 'voice ' : '';

export const VOICE_SHORTCUTS = {
  'assistant.open': {
    combo: 'cmd+KeyJ',
    offMacCombo: 'ctrl+shift+alt+KeyG',
    label: `Open or close ${NAMES.assistant}`,
    plane: 'app',
    group: 'general',
  },
  'voice.talk': {
    combo: 'ctrl+Space',
    offMacCombo: 'ctrl+shift+alt+Space',
    label: 'Start listening, or hold to talk',
    plane: 'app',
    group: 'general',
    needs: 'talking',
  },
  'voice.confirmStep': {
    combo: 'Enter',
    label: `Confirm the ${SPOKEN}step`,
    plane: 'pane',
    group: 'general',
    scope: 'voiceCard',
  },
  'voice.pickFirst': {
    combo: 'Digit1',
    label: `Pick the first ${SPOKEN}choice`,
    plane: 'pane',
    group: 'general',
    scope: 'voiceCard',
  },
  'voice.pickSecond': {
    combo: 'Digit2',
    label: `Pick the second ${SPOKEN}choice`,
    plane: 'pane',
    group: 'general',
    scope: 'voiceCard',
  },
  'voice.pickThird': {
    combo: 'Digit3',
    label: `Pick the third ${SPOKEN}choice`,
    plane: 'pane',
    group: 'general',
    scope: 'voiceCard',
  },
} as const satisfies Record<string, ShortcutEntry>;
