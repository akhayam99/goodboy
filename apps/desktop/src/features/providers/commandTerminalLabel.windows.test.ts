// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { commandTerminalLabel } from './commandTerminalLabel';

vi.hoisted(() => {
  Object.defineProperty(globalThis.navigator, 'userAgent', {
    configurable: true,
    get: () => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
  });
});

describe('commandTerminalLabel on Windows', () => {
  it('names the shell that opens there, before and after the list is read', () => {
    const detected = [{ id: 'terminal', label: 'PowerShell', canRunCommand: true }];

    expect(commandTerminalLabel({ saved: undefined, detected: [] })).toBe('PowerShell');
    expect(commandTerminalLabel({ saved: 'terminal', detected })).toBe('PowerShell');
  });
});
