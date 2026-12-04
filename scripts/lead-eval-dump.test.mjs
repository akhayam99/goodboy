import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { hashOf } from './lead-eval-dump.mjs';

describe('hashOf', () => {
  it('is a sha256 hex of the system text and the message joined by a newline', () => {
    assert.match(hashOf({ system: 'a', message: 'b' }), /^[0-9a-f]{64}$/);
  });

  it('tells a moved line break from the same text', () => {
    assert.notEqual(hashOf({ system: 'a', message: 'b' }), hashOf({ system: 'ab', message: '' }));
  });
});
