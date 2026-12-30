import { eventMatches } from '../../keyboard/dispatcher';
import { SHORTCUTS } from '../../keyboard/registry';
import { TERMINAL_TAB_IDS } from '../../keyboard/TERMINAL_TAB_IDS';
import type { ShortcutId } from '../../keyboard/registry';

type Params = {
  readonly event: KeyboardEvent;
};

const APP_CHORD_IDS: ReadonlyArray<ShortcutId> = [
  ...TERMINAL_TAB_IDS,
  'slot.close',
  'dock.maximize',
  'capture.open',
];

export const isTerminalAppChord = ({ event }: Params): boolean =>
  event.type === 'keydown' &&
  APP_CHORD_IDS.some((id) => eventMatches({ event, entry: SHORTCUTS[id] }));
