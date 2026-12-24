import { describe, expect, it } from 'vitest';
import { modelStatusOf } from './testing/modelStatusOf';
import { parsedModelStatusOf } from './parsedModelStatusOf';

describe('parsedModelStatusOf', () => {
  it('reads what Rust sends', () => {
    const status = modelStatusOf({
      revision: 4,
      state: 'failed',
      failure: 'low-disk',
      message: 'Not enough free space',
      doneBytes: 10,
    });
    expect(parsedModelStatusOf({ value: JSON.parse(JSON.stringify(status)) })).toEqual(status);
  });

  it('reads that the server does not have the file', () => {
    const status = modelStatusOf({ state: 'failed', failure: 'missing' });
    expect(parsedModelStatusOf({ value: status })?.failure).toBe('missing');
  });

  it('reads a status with no failure and no message', () => {
    const status = modelStatusOf({ state: 'ready' });
    expect(parsedModelStatusOf({ value: status })).toEqual(status);
  });

  it('drops an unknown failure kind and keeps the status', () => {
    const parsed = parsedModelStatusOf({
      value: { ...modelStatusOf({ state: 'failed' }), failure: 'meteor' },
    });
    expect(parsed?.failure).toBeNull();
  });

  it.each([
    undefined,
    null,
    'ready',
    4,
    {},
    { revision: 1 },
    { ...modelStatusOf({}), state: 'melting' },
    { ...modelStatusOf({}), sizeBytes: '10' },
  ])('refuses %j', (value) => {
    expect(parsedModelStatusOf({ value })).toBeNull();
  });
});
