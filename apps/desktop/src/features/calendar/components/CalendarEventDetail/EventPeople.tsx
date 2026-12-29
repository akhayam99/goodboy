import { SectionLabel } from '@goodboy/ui';
import type { CalendarEvent } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { isOffered } from '../../../../shared/platform/isOffered';
import { guestsSortedOf } from '../../guestsSortedOf';
import { useGuestPhotos } from '../../hooks/useGuestPhotos';
import { GuestRow } from './GuestRow';

type Props = {
  readonly event: CalendarEvent;
};

export const EventPeople = ({ event }: Props) => {
  const isEventKit = useAppStore(
    (state) =>
      state.calendarSources.find((source) => source.id === event.sourceId)?.kind === 'eventkit',
  );
  const { photos } = useGuestPhotos({
    event,
    isOffered: isEventKit && isOffered({ thing: 'systemContacts' }),
  });
  const guests = guestsSortedOf({ guests: event.attendees });
  return (
    <section aria-label="People" className="flex min-w-0 flex-col gap-tight">
      <SectionLabel label="People" headingLevel={3} count={guests.length} />
      <ul className="flex min-w-0 flex-col gap-tight">
        {guests.map((guest, index) => (
          <GuestRow
            key={`${index}-${guest.name}`}
            guest={guest}
            photo={photos.get(guest.name) ?? null}
          />
        ))}
      </ul>
    </section>
  );
};
