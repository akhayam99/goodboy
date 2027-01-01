// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { movedTextOf } from './movedTextOf';

const KEY = ['ghp', 'abcdefghijklmnopqrstuvwxyz012345'].join('_');

describe('movedTextOf', () => {
  it('masks the keys of earlier messages and keeps the message being sent as written', () => {
    const parts = [
      { name: 'exchanges', text: `The user wrote: push with ${KEY}` },
      { name: 'user', text: `Use ${KEY} from now on` },
    ];
    expect(movedTextOf({ text: '', parts })).toBe(
      `The user wrote: push with [redacted]\n\nUse ${KEY} from now on`,
    );
  });

  it('masks a stored delivery whole, since its parts are not known any more', () => {
    expect(movedTextOf({ text: `push with ${KEY}`, parts: null })).toBe('push with [redacted]');
  });
});
