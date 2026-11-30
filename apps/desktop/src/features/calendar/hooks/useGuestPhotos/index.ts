import { useCallback, useEffect, useRef, useState } from 'react';
import type { CalendarAccessState, CalendarEvent } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { guestPhotoCommands } from '../../guestPhotoCommands';

export const CONTACT_PHOTOS_KEY = 'calendar.contactPhotos';

const ON = 'on';
const OFF = 'off';

type Params = {
  readonly event: CalendarEvent;
  readonly isOffered: boolean;
};

type GuestPhotos = {
  readonly access: CalendarAccessState | null;
  readonly isEnabled: boolean;
  readonly photos: ReadonlyMap<string, string>;
  readonly isAsking: boolean;
  readonly error: string | null;
  readonly ask: () => Promise<void>;
  readonly hide: () => Promise<void>;
  readonly retry: () => Promise<void>;
};

type State = {
  readonly eventId: string | null;
  readonly access: CalendarAccessState | null;
  readonly photos: ReadonlyMap<string, string>;
  readonly error: string | null;
};

type TicketParams = {
  readonly ticket: number;
};

const NO_PHOTOS: ReadonlyMap<string, string> = new Map();
const EMPTY_STATE: State = { eventId: null, access: null, photos: NO_PHOTOS, error: null };

const isOnNow = (): boolean => useAppStore.getState().settings[CONTACT_PHOTOS_KEY] === ON;

export const useGuestPhotos = ({ event, isOffered }: Params): GuestPhotos => {
  const [state, setState] = useState<State>(EMPTY_STATE);
  const [isAsking, setIsAsking] = useState(false);
  const isEnabled = useAppStore((store) => store.settings[CONTACT_PHOTOS_KEY] === ON);
  const latest = useRef(0);
  const { id: eventId, sourceId, start, end } = event;

  const nextTicket = useCallback((): number => {
    latest.current += 1;
    return latest.current;
  }, []);

  const readPhotos = useCallback(
    async ({ ticket }: TicketParams): Promise<void> => {
      try {
        const found = await guestPhotoCommands.photos({
          request: { sourceId, eventId, start, end },
        });
        if (latest.current !== ticket) {
          return;
        }
        setState((previous) => ({
          eventId,
          access: previous.access,
          photos: new Map(found.map((entry) => [entry.name, entry.photo])),
          error: null,
        }));
      } catch (failure) {
        if (latest.current !== ticket) {
          return;
        }
        setState((previous) => ({
          eventId,
          access: previous.access,
          photos: NO_PHOTOS,
          error: formatError(failure),
        }));
      }
    },
    [eventId, sourceId, start, end],
  );

  useEffect(() => {
    if (!isOffered) {
      return;
    }
    const ticket = nextTicket();
    const read = async (): Promise<void> => {
      let readError: string | null = null;
      try {
        await useAppStore.getState().loadSetting(CONTACT_PHOTOS_KEY);
      } catch (failure) {
        readError = formatError(failure);
      }
      let access: CalendarAccessState;
      try {
        access = await guestPhotoCommands.accessState();
      } catch {
        access = 'not-determined';
      }
      if (latest.current !== ticket) {
        return;
      }
      setState({ eventId, access, photos: NO_PHOTOS, error: readError });
      if (access === 'granted' && isOnNow()) {
        await readPhotos({ ticket });
      }
    };
    void read();
    return () => {
      latest.current += 1;
    };
  }, [eventId, isOffered, nextTicket, readPhotos]);

  const ask = async (): Promise<void> => {
    const ticket = nextTicket();
    setIsAsking(true);
    try {
      let access: CalendarAccessState = state.access ?? 'not-determined';
      if (access === 'not-determined') {
        access = await guestPhotoCommands.requestAccess();
      }
      await useAppStore.getState().saveSetting(CONTACT_PHOTOS_KEY, ON);
      if (latest.current !== ticket) {
        return;
      }
      setState({ eventId, access, photos: NO_PHOTOS, error: null });
      if (access === 'granted') {
        await readPhotos({ ticket });
      }
    } catch (failure) {
      if (latest.current === ticket) {
        setState((previous) => ({ ...previous, eventId, error: formatError(failure) }));
      }
    } finally {
      setIsAsking(false);
    }
  };

  const hide = async (): Promise<void> => {
    const ticket = nextTicket();
    try {
      await useAppStore.getState().saveSetting(CONTACT_PHOTOS_KEY, OFF);
    } catch (failure) {
      if (latest.current === ticket) {
        setState((previous) => ({ ...previous, eventId, error: formatError(failure) }));
      }
    }
  };

  const retry = async (): Promise<void> => {
    await readPhotos({ ticket: nextTicket() });
  };

  const current = state.eventId === eventId ? state : EMPTY_STATE;
  return {
    ...current,
    photos: isEnabled ? current.photos : NO_PHOTOS,
    isEnabled,
    isAsking,
    ask,
    hide,
    retry,
  };
};
