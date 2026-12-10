// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { columnPlaceOf } from './columnPlace';
import { railPlaceOf } from './railPlaceOf';

describe('railPlaceOf', () => {
  it('lights the Board while a session is open, since a session is a child of the Board', () => {
    const place = columnPlaceOf({
      hasSession: true,
      isDraftShown: false,
      isBoardShown: false,
      studio: null,
    });

    expect(railPlaceOf({ place })).toBe('board');
  });

  it('keeps every other place as the column place says', () => {
    expect(railPlaceOf({ place: 'board' })).toBe('board');
    expect(railPlaceOf({ place: 'new' })).toBe('new');
    expect(
      railPlaceOf({
        place: columnPlaceOf({
          hasSession: true,
          isDraftShown: false,
          isBoardShown: false,
          studio: 'chat',
        }),
      }),
    ).toBe('chat');
  });

  it('keeps the Calendar door lit on Your list, the way a session keeps the Board lit', () => {
    const place = columnPlaceOf({
      hasSession: false,
      isDraftShown: false,
      isBoardShown: false,
      studio: 'yourList',
    });

    expect(place).toBe('yourList');
    expect(railPlaceOf({ place })).toBe('calendar');
  });

  it('keeps the Calendar door lit on a meeting page', () => {
    const place = columnPlaceOf({
      hasSession: false,
      isDraftShown: false,
      isBoardShown: false,
      studio: 'calendarMeeting',
    });

    expect(place).toBe('calendarMeeting');
    expect(railPlaceOf({ place })).toBe('calendar');
  });
});
