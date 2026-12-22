import type { SessionId } from '@goodboy/types';
import type { PinsChange } from './changeSessionPins';
import type { SessionPin } from './state';

type PlaceParams = {
  readonly sessionId: SessionId;
  readonly beforeId: SessionId | null;
  readonly now: number;
};

type SlotParams = {
  readonly previous: SessionPin | undefined;
  readonly following: SessionPin | undefined;
  readonly own: number;
};

const slotAtOf = ({ previous, following, own }: SlotParams): number => {
  const isAfterPrevious = previous === undefined || own > previous.at;
  const isBeforeFollowing = following === undefined || own < following.at;
  if (isAfterPrevious && isBeforeFollowing) {
    return own;
  }
  if (previous === undefined) {
    return (following?.at ?? own) - 1;
  }
  return previous.at + 1;
};

export const placePin =
  ({ sessionId, beforeId, now }: PlaceParams): PinsChange =>
  (pins) => {
    const rest = pins.filter((pin) => pin.id !== sessionId);
    const found = rest.findIndex((pin) => pin.id === beforeId);
    const index = found === -1 ? rest.length : found;
    const own = pins.find((pin) => pin.id === sessionId)?.at ?? now;
    const moved: SessionPin = {
      id: sessionId,
      at: slotAtOf({ previous: rest[index - 1], following: rest[index], own }),
    };
    const next = [...rest.slice(0, index), moved, ...rest.slice(index)].reduce<
      ReadonlyArray<SessionPin>
    >((spaced, pin) => {
      const previous = spaced.at(-1);
      return [
        ...spaced,
        previous !== undefined && pin.at <= previous.at ? { ...pin, at: previous.at + 1 } : pin,
      ];
    }, []);
    const isSame =
      next.length === pins.length &&
      next.every((pin, at) => pin.id === pins[at]?.id && pin.at === pins[at]?.at);
    return isSame ? pins : next;
  };

type PinParams = {
  readonly sessionId: SessionId;
  readonly now: number;
};

type UnpinParams = {
  readonly sessionId: SessionId;
};

export const addPin =
  ({ sessionId, now }: PinParams): PinsChange =>
  (pins) => {
    if (pins.some((pin) => pin.id === sessionId)) {
      return pins;
    }
    const at = Math.max(now, (pins.at(-1)?.at ?? 0) + 1);
    return [...pins, { id: sessionId, at }];
  };

export const removePin =
  ({ sessionId }: UnpinParams): PinsChange =>
  (pins) =>
    pins.some((pin) => pin.id === sessionId) ? pins.filter((pin) => pin.id !== sessionId) : pins;

export type PinDirection = 'up' | 'down';

type MoveParams = {
  readonly sessionId: SessionId;
  readonly direction: PinDirection;
};

export const movePin =
  ({ sessionId, direction }: MoveParams): PinsChange =>
  (pins) => {
    const index = pins.findIndex((pin) => pin.id === sessionId);
    const neighbour = pins[direction === 'up' ? index - 1 : index + 1];
    const pin = pins[index];
    if (index === -1 || pin === undefined || neighbour === undefined) {
      return pins;
    }
    return pins
      .map((candidate) => {
        if (candidate.id === pin.id) {
          return { ...candidate, at: neighbour.at };
        }
        return candidate.id === neighbour.id ? { ...candidate, at: pin.at } : candidate;
      })
      .sort((first, second) => first.at - second.at);
  };
