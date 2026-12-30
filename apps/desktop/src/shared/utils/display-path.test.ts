import { describe, expect, it } from 'vitest';
import { displayPath } from './display-path';

describe('displayPath', () => {
  it('shows a unix path relative to the working folder and leaves others whole', () => {
    expect(displayPath('/repos/ledger-core/src/main.rs', '/repos/ledger-core')).toBe('src/main.rs');
    expect(displayPath('/repos/ledger-core/src/main.rs', '/repos/ledger-core/')).toBe(
      'src/main.rs',
    );
    expect(displayPath('/repos/ledger-core-two/a.rs', '/repos/ledger-core')).toBe(
      '/repos/ledger-core-two/a.rs',
    );
    expect(displayPath('/repos/ledger-core/a.rs', null)).toBe('/repos/ledger-core/a.rs');
  });

  it('shows a windows path relative to the working folder whatever the case or separator', () => {
    expect(displayPath('C:\\Repos\\Ledger-Core\\src\\main.rs', 'c:/repos/ledger-core')).toBe(
      'src/main.rs',
    );
    expect(displayPath('C:\\Repos\\Notify-Relay\\a.rs', 'C:\\Repos\\Ledger-Core')).toBe(
      'C:\\Repos\\Notify-Relay\\a.rs',
    );
    expect(displayPath('C:\\Repos\\Ledger-Core', 'C:\\Repos\\Ledger-Core')).toBe(
      'C:\\Repos\\Ledger-Core',
    );
  });

  it('writes a relative windows path as git does, and leaves a unix one alone', () => {
    expect(displayPath('src\\main.rs', 'C:\\Repos\\Ledger-Core')).toBe('src/main.rs');
    expect(displayPath('src\\main.rs', '/repos/ledger-core')).toBe('src\\main.rs');
  });
});
