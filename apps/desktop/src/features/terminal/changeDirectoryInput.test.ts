import { afterEach, describe, expect, it, vi } from 'vitest';
import { changeDirectoryInput } from './changeDirectoryInput';

const KILL_LINE = '\x05\x15';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('changeDirectoryInput', () => {
  it('clears whatever is typed on the prompt before the cd, and presses Enter after it', () => {
    expect(changeDirectoryInput({ path: '/repos/notify-relay' })).toBe(
      `${KILL_LINE}cd '/repos/notify-relay'\r`,
    );
  });

  it('quotes a folder with a space or an apostrophe so the shell reads one word', () => {
    expect(changeDirectoryInput({ path: "/repos/Harborline's ledger" })).toBe(
      `${KILL_LINE}cd '/repos/Harborline'\\''s ledger'\r`,
    );
  });

  it('clears the line with the keys PowerShell knows', () => {
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' });

    expect(changeDirectoryInput({ path: "C:\\work\\Harborline's ledger" })).toBe(
      "\x1b[1;5F\x1b[1;5Hcd 'C:\\work\\Harborline''s ledger'\r",
    );
  });
});
