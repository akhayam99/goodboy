import type { MailMessage } from '@goodboy/types';
import { useEffect, useState } from 'react';
import { useAppStore } from '../../../../store';
import { eventsWithRoles } from '../../../../store/slices/calendar/eventsWithRoles';
import { CHECK_STATE } from '../../../../store/slices/notifications/errorRecovery';
import { calendarRangeOf } from '../../../calendar/calendarRangeOf';
import { listCalendarEvents } from '../../../calendar/listCalendarEvents';
import { mailAskedMomentOf } from '../../work/mailAskedMomentOf';
import { mailFreeTimeOf } from '../../work/mailFreeTimeOf';

type Params = {
  readonly message: MailMessage;
  readonly isAsked: boolean;
};

type ReadParams = { readonly message: MailMessage };

const readFreeTime = async ({ message }: ReadParams): Promise<string | null> => {
  const asked = mailAskedMomentOf({ message });
  if (asked === null) {
    return null;
  }
  if (useAppStore.getState().calendarSources.length === 0) {
    await useAppStore.getState().loadCalendarSources();
  }
  const { calendarSources, calendarRoles } = useAppStore.getState();
  if (calendarSources.length === 0) {
    return null;
  }
  const listed = await listCalendarEvents({
    sources: calendarSources.map(({ id, kind }) => ({ id, kind })),
    ...calendarRangeOf({ from: asked.from, days: 1 }),
  });
  if (listed.failedSources.length > 0) {
    return null;
  }
  const events = eventsWithRoles({ events: listed.items, roles: calendarRoles });
  return mailFreeTimeOf({ message, events, now: Date.now() })?.label ?? null;
};

export const useMailFreeTime = ({ message, isAsked }: Params): string | null => {
  const [label, setLabel] = useState<string | null>(null);

  useEffect(() => {
    setLabel(null);
    if (!isAsked) {
      return;
    }
    let isCurrent = true;
    void readFreeTime({ message })
      .then((found) => {
        if (isCurrent) {
          setLabel(found);
        }
      })
      .catch((error: unknown) =>
        useAppStore.getState().reportError({
          recovery: CHECK_STATE,
          title: "Couldn't read your calendar",
          error,
          coalesceKey: 'mail-free-time',
        }),
      );
    return () => {
      isCurrent = false;
    };
  }, [message, isAsked]);

  return label;
};
