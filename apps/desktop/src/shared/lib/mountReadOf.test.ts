// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { mountReadOf } from './mountReadOf';

describe('a mount counts as read only when every fact it needs was read', () => {
  it('waits while the push state is loading', () => {
    expect(mountReadOf({ push: 'reading', remote: 'read' })).toBe('reading');
  });

  it('waits while the pull request read is loading', () => {
    expect(mountReadOf({ push: 'read', remote: 'reading' })).toBe('reading');
  });

  it('is read once both facts landed', () => {
    expect(mountReadOf({ push: 'read', remote: 'read' })).toBe('read');
  });

  it('is failed when the pull request read failed', () => {
    expect(mountReadOf({ push: 'read', remote: 'failed' })).toBe('failed');
  });

  it('is failed when the push state could not be read', () => {
    expect(mountReadOf({ push: 'failed', remote: 'read' })).toBe('failed');
  });
});
