// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { factReadOf } from './factRead';

describe('a fact is read only when its value arrived', () => {
  it('waits while there is no value and no error', () => {
    expect(factReadOf({ hasValue: false, hasError: false })).toBe('reading');
  });

  it('reads once the value is there', () => {
    expect(factReadOf({ hasValue: true, hasError: false })).toBe('read');
  });

  it('keeps a value it has when a later read fails', () => {
    expect(factReadOf({ hasValue: true, hasError: true })).toBe('read');
  });

  it('fails only when there is no value to keep', () => {
    expect(factReadOf({ hasValue: false, hasError: true })).toBe('failed');
  });
});
