import { describe, expect, it } from 'vitest';
import { modelStatusOf } from './testing/modelStatusOf';
import { newerModelStatusOf } from './newerModelStatusOf';

describe('newerModelStatusOf', () => {
  it('takes the first status it sees', () => {
    const incoming = modelStatusOf({ revision: 3 });
    expect(newerModelStatusOf({ current: null, incoming })).toBe(incoming);
  });

  it('takes a higher revision', () => {
    const current = modelStatusOf({ revision: 3, state: 'downloading' });
    const incoming = modelStatusOf({ revision: 4, state: 'ready' });
    expect(newerModelStatusOf({ current, incoming })).toBe(incoming);
  });

  it('drops a late answer with an equal or lower revision', () => {
    const current = modelStatusOf({ revision: 5, state: 'ready' });
    expect(
      newerModelStatusOf({ current, incoming: modelStatusOf({ revision: 5, state: 'idle' }) }),
    ).toBe(current);
    expect(
      newerModelStatusOf({ current, incoming: modelStatusOf({ revision: 2, state: 'failed' }) }),
    ).toBe(current);
  });
});
