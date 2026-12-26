// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { ColumnPlace } from './columnPlace';
import { railRowOf, type RailRow } from './railRowOf';

const ROWS: ReadonlyArray<readonly [ColumnPlace, RailRow]> = [
  [null, 'session'],
  ['home', 'workspace'],
  ['impact', 'workspace'],
  ['help', 'workspace'],
  ['mail', 'workspace'],
  ['notifications', 'workspace'],
  ['addWorkspace', 'workspace'],
  ['yourList', 'calendar'],
  ['calendarMeeting', 'calendar'],
  ['new', 'new'],
  ['board', 'board'],
  ['inbox', 'inbox'],
  ['chat', 'chat'],
  ['calendar', 'calendar'],
  ['workspacePage', 'workspacePage'],
  ['connections', 'connections'],
  ['settings', 'settings'],
];

describe('railRowOf', () => {
  it.each(ROWS)('gives %s exactly one row: %s', (place, row) => {
    expect(railRowOf({ place, isSessionListed: true })).toBe(row);
  });

  it('falls back to the workspace row while the open session has no row, archived or still loading', () => {
    expect(railRowOf({ place: null, isSessionListed: false })).toBe('workspace');
  });
});
