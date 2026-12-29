// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { foregroundLabelOf } from './foregroundLabelOf';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('foregroundLabelOf', () => {
  it('keeps a package manager command as typed', () => {
    expect(foregroundLabelOf({ command: 'pnpm test --watch' })).toBe('pnpm test --watch');
  });

  it('shows the script an interpreter runs, not the interpreter path', () => {
    expect(
      foregroundLabelOf({ command: 'node /work/payments-api/node_modules/.bin/vite --port 4310' }),
    ).toBe('vite --port 4310');
  });

  it('drops the script extension so a package manager reads as typed', () => {
    expect(
      foregroundLabelOf({ command: 'node /usr/local/lib/node_modules/pnpm/bin/pnpm.cjs dev' }),
    ).toBe('pnpm dev');
  });

  it('shortens a path to the program and drops a login shell dash', () => {
    expect(foregroundLabelOf({ command: '/usr/bin/ssh harborline-bastion' })).toBe(
      'ssh harborline-bastion',
    );
    expect(foregroundLabelOf({ command: '-zsh' })).toBe('zsh');
  });

  it('keeps a plain node command and cuts a very long one', () => {
    expect(foregroundLabelOf({ command: 'node' })).toBe('node');
    const label = foregroundLabelOf({ command: `pnpm ${'x'.repeat(200)}` });
    expect(label.length).toBe(60);
    expect(label.endsWith('…')).toBe(true);
  });

  it.each([
    ['C:\\tools\\pnpm.cmd dev', 'pnpm dev'],
    [
      'node.exe C:\\work\\payments-api\\node_modules\\vite\\bin\\vite.js --port 4310',
      'vite --port 4310',
    ],
    ['python.exe .\\scripts\\seed.py', 'seed.py'],
    ['.\\gradlew.bat build', 'gradlew build'],
  ])('reads the windows command %s as %s', (command, label) => {
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' });
    expect(foregroundLabelOf({ command })).toBe(label);
  });

  it('is empty for an empty command', () => {
    expect(foregroundLabelOf({ command: '   ' })).toBe('');
  });
});
