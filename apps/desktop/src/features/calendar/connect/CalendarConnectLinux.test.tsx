// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { CalendarConnectActions } from './CalendarConnectActions';
import { calendarCommands } from './calendarCommands';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('connecting a calendar where the Mac calendars do not exist', () => {
  it('offers only the calendar link and never asks the system for access', () => {
    const accessState = vi.spyOn(calendarCommands, 'accessState');

    render(<CalendarConnectActions isMacOffered={false} />);

    screen.getByRole('button', { name: 'Add a calendar link' });
    expect(screen.queryByRole('button', { name: "Use this Mac's calendars" })).toBeNull();
    expect(accessState).not.toHaveBeenCalled();
  });
});
