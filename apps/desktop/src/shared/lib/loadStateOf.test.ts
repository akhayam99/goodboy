import { describe, expect, it } from 'vitest';
import { loadStateOf } from './loadStateOf';

const FAILURE = new Error('Read failed');

describe('loadStateOf', () => {
  it.each([
    { hasLoaded: true, isLoading: false, error: null, count: 2, expected: 'ready' },
    { hasLoaded: false, isLoading: false, error: FAILURE, count: 0, expected: 'error' },
    { hasLoaded: false, isLoading: false, error: null, count: 0, expected: 'loading' },
    { hasLoaded: true, isLoading: false, error: null, count: 0, expected: 'empty' },
    { hasLoaded: true, isLoading: true, error: null, count: 0, expected: 'empty' },
    { hasLoaded: true, isLoading: false, error: undefined, count: 0, expected: 'empty' },
  ])(
    '$hasLoaded, $isLoading, $error, $count: $expected',
    ({ hasLoaded, isLoading, error, count, expected }) => {
      expect(loadStateOf({ hasLoaded, isLoading, error, count })).toBe(expected);
    },
  );
});
