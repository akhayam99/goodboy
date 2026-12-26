// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { switcherStepOf } from './switcherStepOf';

const IDS = ['a', 'b', 'c'];

describe('switcherStepOf', () => {
  it('moves one row and stops at the end', () => {
    expect(switcherStepOf({ key: 'ArrowDown', ids: IDS, activeId: 'a' })).toBe('b');
    expect(switcherStepOf({ key: 'ArrowDown', ids: IDS, activeId: 'c' })).toBe('c');
    expect(switcherStepOf({ key: 'ArrowUp', ids: IDS, activeId: 'c' })).toBe('b');
  });

  it('goes up to the field from the first row, and starts from the first with none picked', () => {
    expect(switcherStepOf({ key: 'ArrowUp', ids: IDS, activeId: 'a' })).toBe('field');
    expect(switcherStepOf({ key: 'ArrowDown', ids: IDS, activeId: null })).toBe('a');
  });

  it('ignores other keys and an empty list', () => {
    expect(switcherStepOf({ key: 'Enter', ids: IDS, activeId: 'a' })).toBeNull();
    expect(switcherStepOf({ key: 'ArrowDown', ids: [], activeId: null })).toBeNull();
  });
});
