// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { mountReadOf } from './mountReadOf';

describe('a mount counts as read only when every fact it needs was read', () => {
  it('waits while the push state is loading', () => {
    expect(mountReadOf({ push: 'reading', github: 'read', isGithubOffline: false })).toBe(
      'reading',
    );
  });

  it('waits while the pull request read is loading', () => {
    expect(mountReadOf({ push: 'read', github: 'reading', isGithubOffline: false })).toBe(
      'reading',
    );
  });

  it('is read once both facts landed', () => {
    expect(mountReadOf({ push: 'read', github: 'read', isGithubOffline: false })).toBe('read');
  });

  it('is failed when the pull request read failed', () => {
    expect(mountReadOf({ push: 'read', github: 'failed', isGithubOffline: false })).toBe('failed');
  });

  it('is failed when the push state could not be read', () => {
    expect(mountReadOf({ push: 'failed', github: 'read', isGithubOffline: false })).toBe('failed');
  });

  it('treats GitHub not connected as a definitive read, not a failure', () => {
    expect(mountReadOf({ push: 'read', github: 'failed', isGithubOffline: true })).toBe('read');
    expect(mountReadOf({ push: 'read', github: 'reading', isGithubOffline: true })).toBe('read');
  });
});
