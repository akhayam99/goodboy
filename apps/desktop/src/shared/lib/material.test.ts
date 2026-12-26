// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  applyDocumentMaterial,
  bootstrapMaterial,
  getAppliedMaterial,
  switchMaterial,
} from './material';
import { STORAGE_KEYS } from './storage-keys';

let stop: () => void = () => undefined;

beforeEach(() => {
  localStorage.clear();
  applyDocumentMaterial({ material: 'solid' });
});

afterEach(() => {
  stop();
  stop = () => undefined;
  applyDocumentMaterial({ material: 'solid' });
});

describe('the glass switch', () => {
  it('starts solid on a fresh install and on a value it does not know', () => {
    stop = bootstrapMaterial();
    expect(getAppliedMaterial()).toBe('solid');

    stop();
    localStorage.setItem(STORAGE_KEYS.material, 'frosted');
    stop = bootstrapMaterial();
    expect(getAppliedMaterial()).toBe('solid');
  });

  it('marks the root, remembers the choice and comes back after a relaunch', () => {
    switchMaterial({ to: 'glass' });
    expect(document.documentElement.getAttribute('data-material')).toBe('glass');
    expect(localStorage.getItem(STORAGE_KEYS.material)).toBe('glass');

    applyDocumentMaterial({ material: 'solid' });
    stop = bootstrapMaterial();
    expect(getAppliedMaterial()).toBe('glass');

    switchMaterial({ to: 'solid' });
    expect(document.documentElement.getAttribute('data-material')).toBeNull();
    expect(localStorage.getItem(STORAGE_KEYS.material)).toBe('solid');
  });

  it('follows a switch made in another window until it stops', () => {
    stop = bootstrapMaterial();
    window.dispatchEvent(
      new StorageEvent('storage', { key: STORAGE_KEYS.material, newValue: 'glass' }),
    );
    expect(getAppliedMaterial()).toBe('glass');

    stop();
    window.dispatchEvent(
      new StorageEvent('storage', { key: STORAGE_KEYS.material, newValue: 'solid' }),
    );
    expect(getAppliedMaterial()).toBe('glass');
  });
});
