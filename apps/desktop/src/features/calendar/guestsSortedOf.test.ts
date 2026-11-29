import { describe, expect, it } from 'vitest';
import type { CalendarGuest, CalendarGuestStatus } from '@goodboy/types';
import { guestsSortedOf } from './guestsSortedOf';

type GuestParams = {
  readonly name: string;
  readonly status?: CalendarGuestStatus;
  readonly isOrganizer?: boolean;
  readonly isYou?: boolean;
};

const guestOf = ({
  name,
  status = 'accepted',
  isOrganizer = false,
  isYou = false,
}: GuestParams): CalendarGuest => ({ name, status, isOrganizer, isYou });

const namesOf = (guests: ReadonlyArray<CalendarGuest>) => guests.map((guest) => guest.name);

describe('guestsSortedOf', () => {
  it('puts the organizer first and you last', () => {
    const sorted = guestsSortedOf({
      guests: [
        guestOf({ name: 'Nia Berg', isYou: true }),
        guestOf({ name: 'Teo Acme' }),
        guestOf({ name: 'Mara Cascadia', isOrganizer: true }),
      ],
    });
    expect(namesOf(sorted)).toEqual(['Mara Cascadia', 'Teo Acme', 'Nia Berg']);
  });

  it('moves guests who declined after those who may come, before you', () => {
    const sorted = guestsSortedOf({
      guests: [
        guestOf({ name: 'Dov Northwind', status: 'declined' }),
        guestOf({ name: 'Nia Berg', isYou: true, status: 'declined' }),
        guestOf({ name: 'Lea Harborline', status: 'tentative' }),
        guestOf({ name: 'Ines Acme', status: 'pending' }),
      ],
    });
    expect(namesOf(sorted)).toEqual(['Lea Harborline', 'Ines Acme', 'Dov Northwind', 'Nia Berg']);
  });

  it('keeps the invite order among equals and leaves its input alone', () => {
    const guests = [guestOf({ name: 'Bo Acme' }), guestOf({ name: 'Al Acme' })];
    expect(namesOf(guestsSortedOf({ guests }))).toEqual(['Bo Acme', 'Al Acme']);
    expect(namesOf(guests)).toEqual(['Bo Acme', 'Al Acme']);
  });
});
