import { describe, expect, it } from 'vitest';
import { sourceNameOf } from './sourceNameOf';

describe('sourceNameOf', () => {
  it('names the Mac source short and long', () => {
    const source = { kind: 'eventkit', label: 'Anything' } as const;
    expect(sourceNameOf({ source })).toBe('This Mac');
    expect(sourceNameOf({ source, isLong: true })).toBe('Calendars on this Mac');
  });

  it('keeps the label of a link source', () => {
    const source = { kind: 'ics', label: 'calendar.northwind.example' } as const;
    expect(sourceNameOf({ source })).toBe('calendar.northwind.example');
    expect(sourceNameOf({ source, isLong: true })).toBe('calendar.northwind.example');
  });
});
