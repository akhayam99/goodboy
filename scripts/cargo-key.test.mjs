import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { cargoHashOf, channelOf, withoutOwnVersion } from './cargo-key.mjs';

const lockOf = ({ own = '0.77.0', serde = '1.0.0' } = {}) =>
  [
    '[[package]]',
    'name = "goodboy-desktop"',
    `version = "${own}"`,
    'dependencies = [',
    ' "serde",',
    ']',
    '',
    '[[package]]',
    'name = "serde"',
    `version = "${serde}"`,
    '',
  ].join('\n');

const TOOLCHAIN = '[toolchain]\nchannel = "1.98.1"\n';

describe('the cargo cache key', () => {
  it('stays when a release raises our own version', () => {
    assert.equal(
      cargoHashOf({ lock: lockOf({ own: '0.77.0' }), toolchain: TOOLCHAIN }),
      cargoHashOf({ lock: lockOf({ own: '0.78.0' }), toolchain: TOOLCHAIN }),
    );
  });

  it('moves when a dependency or the toolchain does', () => {
    const before = cargoHashOf({ lock: lockOf(), toolchain: TOOLCHAIN });
    assert.notEqual(
      cargoHashOf({ lock: lockOf({ serde: '1.0.1' }), toolchain: TOOLCHAIN }),
      before,
    );
    assert.notEqual(
      cargoHashOf({ lock: lockOf(), toolchain: TOOLCHAIN.replace('1.98.1', '1.99.0') }),
      before,
    );
  });

  it('drops one line and no other version', () => {
    const kept = withoutOwnVersion({ lock: lockOf() });
    assert.match(kept, /name = "serde"\nversion = "1\.0\.0"/);
    assert.equal(lockOf().split('\n').length - kept.split('\n').length, 1);
  });

  it('fails when our crate or the channel is not there', () => {
    assert.throws(() => withoutOwnVersion({ lock: 'name = "serde"\n' }), /goodboy-desktop/);
    assert.throws(() => channelOf({ toolchain: '[toolchain]\n' }), /no channel/);
  });
});
