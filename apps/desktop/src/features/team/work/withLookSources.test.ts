import { describe, expect, it } from 'vitest';
import type { LookSource } from './threadLookTypes';
import { withLookSources } from './withLookSources';

const sourceOf = (source: Partial<LookSource> & Pick<LookSource, 'key'>): LookSource => ({
  label: source.key,
  read: 'whole',
  place: null,
  replaces: [],
  ...source,
});

describe('withLookSources', () => {
  it('names the opened thread in place of the search that found it', () => {
    const line = withLookSources({
      sources: [sourceOf({ key: 'here' }), sourceOf({ key: 'threads' })],
      added: [sourceOf({ key: 'thread:th1', replaces: ['threads'] })],
    });

    expect(line.map(({ key }) => key)).toEqual(['here', 'thread:th1']);
  });

  it('keeps a search that failed, also when something was opened after', () => {
    const line = withLookSources({
      sources: [sourceOf({ key: 'tracker:linear', read: 'part' })],
      added: [sourceOf({ key: 'task:t1', replaces: ['tracker:linear'] })],
    });

    expect(line).toHaveLength(2);
  });

  it('calls a source read in part when one of its reads failed', () => {
    const [line] = withLookSources({
      sources: [sourceOf({ key: 'tracker:linear' })],
      added: [sourceOf({ key: 'tracker:linear', read: 'none' })],
    });

    expect(line?.read).toBe('part');
  });

  it('tells two threads of one channel apart', () => {
    const line = withLookSources({
      sources: [sourceOf({ key: 'thread:th1', label: '#bugs' })],
      added: [sourceOf({ key: 'thread:th2', label: '#bugs' })],
    });

    expect(line.map(({ label }) => label)).toEqual(['#bugs', '#bugs (2)']);
  });
});
