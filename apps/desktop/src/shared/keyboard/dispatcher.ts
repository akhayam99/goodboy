import { currentPlatform } from '../platform';
import { recordShortcut } from '../utils/actionRing';
import { isTerminalFocused } from './isTerminalFocused';
import { isTextEntryTarget, isTypingTarget } from './isTypingTarget';
import { letterHold } from './letterHold';
import { typedKeyOf } from './typedKeyOf';
import { SHORTCUTS, platformCombo, type ShortcutEntry, type ShortcutId } from './registry';
import type { ShortcutScope } from './shortcutScopes';

type Parsed = {
  readonly code: string;
  readonly meta: boolean;
  readonly ctrl: boolean;
  readonly shift: boolean;
  readonly alt: boolean;
};

const parseCombo = (combo: string): Parsed => {
  const parts = combo.split('+');
  return {
    code: parts[parts.length - 1] ?? '',
    meta: parts.includes('cmd'),
    ctrl: parts.includes('ctrl'),
    shift: parts.includes('shift'),
    alt: parts.includes('alt'),
  };
};

type MatchParams = {
  readonly event: KeyboardEvent;
  readonly entry: ShortcutEntry;
};

type EntryParams = {
  readonly entry: ShortcutEntry;
};

const isDefaultCombo = ({ entry }: EntryParams): boolean =>
  platformCombo({ entry }) ===
  (currentPlatform() === 'darwin' ? entry.combo : (entry.offMacCombo ?? entry.combo));

export const eventMatches = ({ event, entry }: MatchParams): boolean => {
  const typedKey = typedKeyOf({ entry });
  if (typedKey !== undefined && isDefaultCombo({ entry }) && event.key.length === 1) {
    return event.key === typedKey && !event.metaKey && !event.ctrlKey && !event.altKey;
  }
  const parsed = parseCombo(platformCombo({ entry }));
  const onMac = currentPlatform() === 'darwin';
  const wantsMeta = onMac ? parsed.meta : false;
  const wantsCtrl = onMac ? parsed.ctrl : parsed.ctrl || parsed.meta;
  return (
    event.code === parsed.code &&
    event.metaKey === wantsMeta &&
    event.ctrlKey === wantsCtrl &&
    event.shiftKey === parsed.shift &&
    event.altKey === parsed.alt
  );
};

type Handler = (event: KeyboardEvent) => void | boolean;

export type RegistrationOptions = {
  readonly canDecline?: boolean;
};

type Registration = {
  readonly id: ShortcutId;
  readonly handler: Handler;
  readonly canDecline: boolean;
};

const registrations = new Map<ShortcutId, Registration>();

type HoldReleaseParams = {
  readonly isKeyUp: boolean;
};

type HoldParams = {
  readonly id: ShortcutId;
  readonly onPress: () => void;
  readonly onRelease: (params: HoldReleaseParams) => void;
};

type Hold = HoldParams & {
  isDown: boolean;
};

type EventParams = {
  readonly event: KeyboardEvent;
};

type HoldRef = {
  readonly hold: Hold;
};

type KeyUpParams = {
  readonly code: string;
  readonly key: string;
};

type LeftKeyListener = {
  readonly onPress: (params: PressParams) => void;
  readonly onLeftKey: (params: EventParams) => void;
};

type PressParams = {
  readonly key: string | null;
};

type LeftKeysParams = {
  readonly listener: LeftKeyListener;
};

const holds = new Map<ShortcutId, Hold>();
const leftKeyListeners = new Set<LeftKeyListener>();
let listening = false;

const LAYER_SCOPES: ReadonlySet<ShortcutScope> = new Set<ShortcutScope>(['voiceCard']);

type RankParams = {
  readonly id: ShortcutId;
};

const precedenceOf = ({ id }: RankParams): number => {
  const entry: ShortcutEntry = SHORTCUTS[id];
  if (entry.scope === undefined) {
    return 0;
  }
  return LAYER_SCOPES.has(entry.scope) ? 2 : 1;
};

const isPlainKey = (entry: ShortcutEntry): boolean => {
  const parsed = parseCombo(platformCombo({ entry }));
  return !parsed.meta && !parsed.ctrl && !parsed.alt && !parsed.shift;
};

export const MODAL_SELECTOR = '[role="dialog"][aria-modal="true"]';

const hasLetter = ({ event }: EventParams): boolean =>
  event.code.startsWith('Key') || /^\p{L}$/u.test(event.key);

export const plainKeyYields = (event: KeyboardEvent): boolean =>
  event.defaultPrevented ||
  (letterHold.isOn && hasLetter({ event })) ||
  isTypingTarget(event.target) ||
  isTerminalFocused() ||
  document.querySelector(MODAL_SELECTOR) !== null;

const typingWins = (event: KeyboardEvent): boolean => {
  if (currentPlatform() === 'darwin') {
    return false;
  }
  if (event.getModifierState('AltGraph')) {
    return true;
  }
  return event.altKey && isTextEntryTarget(event.target);
};

const isControlOnly = ({ entry }: EntryParams): boolean => {
  const parsed = parseCombo(platformCombo({ entry }));
  return parsed.ctrl && !parsed.shift && !parsed.alt && !parsed.meta;
};

const pressHold = ({ event }: EventParams): boolean => {
  for (const hold of holds.values()) {
    const entry = SHORTCUTS[hold.id];
    if (!eventMatches({ event, entry })) {
      continue;
    }
    if (!hold.isDown && isControlOnly({ entry }) && isTerminalFocused()) {
      continue;
    }
    event.preventDefault();
    if (!hold.isDown) {
      hold.isDown = true;
      hold.onPress();
    }
    return true;
  }
  return false;
};

const releaseHold = ({ hold, isKeyUp }: HoldRef & HoldReleaseParams): void => {
  if (!hold.isDown) {
    return;
  }
  hold.isDown = false;
  hold.onRelease({ isKeyUp });
};

const onKeyUp = ({ code, key }: KeyUpParams): void => {
  for (const hold of holds.values()) {
    const parsed = parseCombo(platformCombo({ entry: SHORTCUTS[hold.id] }));
    const isModifierKey =
      (parsed.alt && key === 'Alt') ||
      (parsed.shift && key === 'Shift') ||
      (parsed.ctrl && key === 'Control') ||
      (parsed.meta && key === 'Meta');
    if (code === parsed.code || isModifierKey) {
      releaseHold({ hold, isKeyUp: true });
    }
  }
};

const onWindowBlur = (): void => {
  for (const hold of holds.values()) {
    releaseHold({ hold, isKeyUp: false });
  }
};

const onKeyDown = (event: KeyboardEvent): void => {
  if (typingWins(event)) {
    return;
  }
  if (pressHold({ event })) {
    return;
  }
  const ordered = [...registrations.values()].sort(
    (first, second) => precedenceOf({ id: second.id }) - precedenceOf({ id: first.id }),
  );
  for (const registration of ordered) {
    const entry: ShortcutEntry = SHORTCUTS[registration.id];
    if (!eventMatches({ event, entry })) {
      continue;
    }
    if ((isPlainKey(entry) || entry.yieldsToText === true) && plainKeyYields(event)) {
      continue;
    }
    if (registration.canDecline) {
      if (registration.handler(event) === false) {
        continue;
      }
      event.preventDefault();
      recordShortcut({ id: registration.id });
      return;
    }
    event.preventDefault();
    recordShortcut({ id: registration.id });
    registration.handler(event);
    return;
  }
  if (!event.defaultPrevented) {
    leftKeyListeners.forEach((listener) => listener.onLeftKey({ event }));
  }
};

const onPointerPress = (): void =>
  leftKeyListeners.forEach((listener) => listener.onPress({ key: null }));

const onKeyPress = ({ key }: KeyboardEvent): void =>
  leftKeyListeners.forEach((listener) => listener.onPress({ key }));

const startListening = (): void => {
  if (listening || typeof window === 'undefined') {
    return;
  }
  window.addEventListener('pointerdown', onPointerPress, true);
  window.addEventListener('keydown', onKeyPress, true);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onWindowBlur);
  listening = true;
};

const stopListening = (): void => {
  const isNeeded = registrations.size > 0 || holds.size > 0 || leftKeyListeners.size > 0;
  if (!listening || isNeeded || typeof window === 'undefined') {
    return;
  }
  window.removeEventListener('pointerdown', onPointerPress, true);
  window.removeEventListener('keydown', onKeyPress, true);
  window.removeEventListener('keydown', onKeyDown);
  window.removeEventListener('keyup', onKeyUp);
  window.removeEventListener('blur', onWindowBlur);
  listening = false;
};

export const registerShortcut = (
  id: ShortcutId,
  handler: Handler,
  options: RegistrationOptions = {},
): (() => void) => {
  if (import.meta.env.DEV && registrations.has(id)) {
    console.warn(`[shortcuts] ${id} registered twice, the later registration wins`);
  }
  registrations.set(id, { id, handler, canDecline: options.canDecline === true });
  startListening();
  return () => {
    if (registrations.get(id)?.handler === handler) {
      registrations.delete(id);
    }
    stopListening();
  };
};

export const listenToLeftKeys = ({ listener }: LeftKeysParams): (() => void) => {
  leftKeyListeners.add(listener);
  startListening();
  return () => {
    leftKeyListeners.delete(listener);
    stopListening();
  };
};

export const registerHoldShortcut = ({ id, onPress, onRelease }: HoldParams): (() => void) => {
  const hold: Hold = { id, onPress, onRelease, isDown: false };
  holds.set(id, hold);
  startListening();
  return () => {
    releaseHold({ hold, isKeyUp: false });
    if (holds.get(id) === hold) {
      holds.delete(id);
    }
    stopListening();
  };
};
