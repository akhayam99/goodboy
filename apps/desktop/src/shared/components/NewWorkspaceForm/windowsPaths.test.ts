// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cloneFailureLine } from './cloneFailureLine';
import { defaultCloneDestination } from './defaultCloneDestination';

const platform = vi.hoisted(() => ({ current: 'darwin' }));
vi.mock('../../platform', () => ({ currentPlatform: () => platform.current }));

afterEach(() => {
  platform.current = 'darwin';
});

const refusedLine = () =>
  cloneFailureLine({
    failure: {
      kind: 'destination_not_a_folder',
      message: 'refused',
      destination: 'ledger-core',
      suggestion: null,
      host: null,
    },
  });

describe('where a clone goes', () => {
  it('starts in the home folder of this computer', () => {
    expect(defaultCloneDestination({ name: 'ledger-core' })).toBe('~/Developer/ledger-core');
    platform.current = 'win32';
    expect(defaultCloneDestination({ name: 'ledger-core' })).toBe('~\\Code\\ledger-core');
  });

  it('says how a folder path starts on this computer', () => {
    expect(refusedLine()).toContain('starts with ~/ or /.');
    platform.current = 'win32';
    expect(refusedLine()).toContain('starts with ~\\ or C:\\.');
  });
});
