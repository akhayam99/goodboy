import { afterEach, describe, expect, it, vi } from 'vitest';
import { savedInvocationOf } from './savedInvocationOf';

const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)';
const SHIFT_ENTER = '\u001B[13;28;13;1;16;1_\u001B[13;28;13;0;16;1_';
const TWO_LINES = '#!/usr/bin/env bash\nset -euo pipefail\npnpm install\npnpm test\n';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('savedInvocationOf', () => {
  it('types the one line that runs as it is', () => {
    expect(savedInvocationOf({ body: 'pnpm dev' })).toBe('pnpm dev');
    expect(savedInvocationOf({ body: '#!/usr/bin/env bash\nset -e\npnpm dev\n' })).toBe('pnpm dev');
  });

  it('gives the whole body of several lines to bash, so the shell you type in stays as it was', () => {
    expect(savedInvocationOf({ body: TWO_LINES })).toBe(
      `\u001B[200~bash -c '${TWO_LINES.trim()}'\u001B[201~`,
    );
    expect(savedInvocationOf({ body: "echo 'a'\necho b" })).toBe(
      "\u001B[200~bash -c 'echo '\\''a'\\''\necho b'\u001B[201~",
    );
  });

  it('types every line into PowerShell on Windows, without the lines only bash reads', () => {
    vi.stubGlobal('navigator', { userAgent: WINDOWS });
    expect(savedInvocationOf({ body: TWO_LINES })).toBe(`pnpm install${SHIFT_ENTER}pnpm test`);
  });

  it('keeps what a text of several lines holds on Windows: comments, blank lines and spaces', () => {
    vi.stubGlobal('navigator', { userAgent: WINDOWS });
    const body = "$notes = @'\n# Harborline\n\n  - berths\n'@\nSet-Content notes.md $notes";
    expect(savedInvocationOf({ body: `# saves the notes\n${body}\n` })).toBe(
      body.replaceAll('\n', SHIFT_ENTER),
    );
  });
});
