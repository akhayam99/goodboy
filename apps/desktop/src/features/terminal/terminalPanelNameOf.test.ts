import { describe, expect, it } from 'vitest';
import { terminalPanelNameOf } from './terminalPanelNameOf';

describe('terminalPanelNameOf', () => {
  it('gives each of the three panels its own name', () => {
    expect(terminalPanelNameOf({ key: 'terminal' })).toBe('Terminal');
    expect(terminalPanelNameOf({ key: 'terminal:2' })).toBe('Terminal 2');
    expect(terminalPanelNameOf({ key: 'terminal:3' })).toBe('Terminal 3');
  });
});
