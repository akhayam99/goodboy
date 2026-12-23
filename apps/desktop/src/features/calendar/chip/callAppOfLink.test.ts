import { describe, expect, it } from 'vitest';
import { callAppOfLink } from './callAppOfLink';

describe('callAppOfLink', () => {
  it('names the call app that owns the host of the link', () => {
    expect(callAppOfLink({ link: 'https://acme.zoom.us/j/123' })).toBe('zoom');
    expect(callAppOfLink({ link: 'https://teams.microsoft.com/l/meetup-join/1' })).toBe('teams');
    expect(callAppOfLink({ link: 'https://app.slack.com/huddle/T1/C1' })).toBe('slack');
  });

  it('names no app for a link a browser opens, and for no link', () => {
    expect(callAppOfLink({ link: 'https://meet.google.com/abc-defg-hij' })).toBeNull();
    expect(callAppOfLink({ link: 'https://notzoom.us/j/123' })).toBeNull();
    expect(callAppOfLink({ link: null })).toBeNull();
  });
});
