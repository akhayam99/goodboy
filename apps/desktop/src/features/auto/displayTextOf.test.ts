// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { displayTextOf } from './displayTextOf';

const HOME = ['', 'Users', 'robinhale', 'work', 'ledger-core'].join('/');

describe('displayTextOf', () => {
  const places = [{ key: 'gb-9r7w8o', label: 'ledger-core on ak/retry' }];

  it('names a known worktree id by its area and branch', () => {
    expect(displayTextOf({ text: 'gb-9r7w8o detached at origin/main', places })).toBe(
      'ledger-core on ak/retry detached at origin/main',
    );
  });

  it('says its worktree for an id it cannot place', () => {
    expect(displayTextOf({ text: 'gb-iq3mmm untouched', places })).toBe('its worktree untouched');
  });

  it('cuts a home prefix down to the last two path parts', () => {
    expect(displayTextOf({ text: `Edit ${HOME}/src/index.ts now`, places: [] })).toBe(
      'Edit src/index.ts now',
    );
    expect(displayTextOf({ text: 'Edit ~/work/notify-relay/README.md', places: [] })).toBe(
      'Edit notify-relay/README.md',
    );
  });

  it('drops a uuid and keeps plain text as it is', () => {
    expect(
      displayTextOf({ text: 'Resume 0b6f3c1e-7a42-4d0e-9c1b-5e8d2f7a1b34 now', places: [] }),
    ).toBe('Resume now');
    expect(displayTextOf({ text: 'Make the retry idempotent', places: [] })).toBe(
      'Make the retry idempotent',
    );
  });
});
