// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { WEEK_GRID_PRIMITIVE_SCENES } from './primitive';

afterEach(cleanup);

describe('the week grid scenes', () => {
  it.each(['week-grid-dark', 'week-grid-light'] as const)(
    '%s draws seven days with today marked and the busy blocks quiet',
    async (id) => {
      const Scene = WEEK_GRID_PRIMITIVE_SCENES[id];
      render(<Scene />);

      const week = await screen.findByRole('group', { name: 'Week' });
      expect(within(week).getAllByRole('region')).toHaveLength(7);
      expect(
        within(week).getByRole('region', { name: 'Wed 2 Dec' }).hasAttribute('data-today'),
      ).toBe(true);
      expect(within(week).getAllByRole('button', { name: /Busy/ })).toHaveLength(2);
      const bands = week.querySelectorAll('[data-week-band]');
      expect(bands.length).toBeGreaterThan(0);
      const allDay = within(week).getByRole('list', { name: 'Wed 2 Dec all day' });
      expect(allDay.querySelectorAll('[data-week-all-day]')).toHaveLength(1);
      within(allDay).getByRole('button', { name: '2 more all day' });
    },
  );
});
