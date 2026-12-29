// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { displayTextOf } from './displayTextOf';

const HOME = ['', 'Users', 'robinhale', 'work', 'ledger-core'].join('/');

afterEach(() => {
  vi.unstubAllGlobals();
});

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

  it.each([
    ['Edit C:\\Users\\Rowan Vale\\work\\ledger-core\\src\\index.ts now', 'Edit src/index.ts now'],
    ['Edit c:/Users/robin/work/ledger-core/README.md', 'Edit ledger-core/README.md'],
    ['Edit ~\\notes.md', 'Edit notes.md'],
    ['Left C:\\Users\\robin\\.goodboy\\wt\\a1b2c3d4 clean', 'Left its worktree clean'],
    ['cwd:/Users/robin/work/ledger-core/README.md', 'cwd:ledger-core/README.md'],
  ])('cuts a windows home prefix too: %s', (text, shown) => {
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' });
    expect(displayTextOf({ text, places: [] })).toBe(shown);
  });

  it('drops a uuid and keeps plain text as it is', () => {
    expect(
      displayTextOf({ text: 'Resume 0b6f3c1e-7a42-4d0e-9c1b-5e8d2f7a1b34 now', places: [] }),
    ).toBe('Resume now');
    expect(displayTextOf({ text: 'Make the retry idempotent', places: [] })).toBe(
      'Make the retry idempotent',
    );
  });

  it('drops a bracketed reason code and turns a bare one into its sentence', () => {
    expect(
      displayTextOf({ text: 'Run it again (model_not_available) on ledger-core', places: [] }),
    ).toBe('Run it again on ledger-core');
    expect(displayTextOf({ text: 'It failed: model_not_available.', places: [] })).toBe(
      "It failed: its model isn't available on this account.",
    );
    expect(displayTextOf({ text: 'Fix the authentication bug', places: [] })).toBe(
      'Fix the authentication bug',
    );
  });
});
