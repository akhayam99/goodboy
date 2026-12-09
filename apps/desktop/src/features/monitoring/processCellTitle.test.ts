import { describe, expect, it } from 'vitest';
import { processCellTitle } from './processCellTitle';

describe('processCellTitle', () => {
  it('joins the process name and the pid', () => {
    expect(processCellTitle({ name: 'ControlCenter', pid: 689 })).toBe('ControlCenter 689');
  });

  it('keeps the part that exists', () => {
    expect(processCellTitle({ name: 'node', pid: null })).toBe('node');
    expect(processCellTitle({ name: null, pid: 73724 })).toBe('73724');
    expect(processCellTitle({ name: '', pid: 73724 })).toBe('73724');
  });

  it('has no title for an empty cell', () => {
    expect(processCellTitle({ name: null, pid: null })).toBeUndefined();
  });
});
