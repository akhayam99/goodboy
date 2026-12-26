// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { FileDiff } from '@goodboy/types';
import { stepPath } from './fileOrder';
import type { ViewedState } from './reviewedFiles';

const fileAt = (path: string): FileDiff => ({
  path,
  status: 'modified',
  additions: 1,
  deletions: 0,
  binary: false,
  hunks: [],
});

const ORDER = ['a', 'b', 'c', 'd'];

describe('stepPath', () => {
  const any = () => true;

  it('walks forward and backward', () => {
    expect(stepPath({ order: ORDER, from: 'b', delta: 1, accepts: any })).toBe('c');
    expect(stepPath({ order: ORDER, from: 'b', delta: -1, accepts: any })).toBe('a');
  });

  it('skips the paths it does not accept', () => {
    const accepts = (path: string) => path !== 'c';
    expect(stepPath({ order: ORDER, from: 'b', delta: 1, accepts })).toBe('d');
  });

  it('starts at the first accepted path from nowhere', () => {
    expect(stepPath({ order: ORDER, from: null, delta: 1, accepts: any })).toBe('a');
    expect(stepPath({ order: ORDER, from: null, delta: -1, accepts: any })).toBe('a');
  });

  it('steps from a path that is hidden', () => {
    const accepts = (path: string) => path !== 'b';
    expect(stepPath({ order: ORDER, from: 'b', delta: 1, accepts })).toBe('c');
    expect(stepPath({ order: ORDER, from: 'b', delta: -1, accepts })).toBe('a');
  });

  it('stops at the ends', () => {
    expect(stepPath({ order: ORDER, from: 'd', delta: 1, accepts: any })).toBeNull();
    expect(stepPath({ order: ORDER, from: 'a', delta: -1, accepts: any })).toBeNull();
  });
});
