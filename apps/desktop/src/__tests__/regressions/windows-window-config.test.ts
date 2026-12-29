// @vitest-environment node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

type WindowConfig = Readonly<Record<string, unknown>>;
type Config = { readonly app: { readonly windows: readonly WindowConfig[] } };
type WindowIn = { readonly file: string };

const SHARED = [
  'title',
  'width',
  'height',
  'minWidth',
  'minHeight',
  'center',
  'resizable',
  'fullscreen',
  'visible',
] as const;

const windowIn = ({ file }: WindowIn): WindowConfig => {
  const path = join(__dirname, '..', '..', '..', 'src-tauri', file);
  const config: Config = JSON.parse(readFileSync(path, 'utf8'));
  return config.app.windows[0] ?? {};
};

const mac = windowIn({ file: 'tauri.conf.json' });
const windows = windowIn({ file: 'tauri.windows.conf.json' });

describe('the window on Windows', () => {
  it('has the size and the start of the one on a Mac', () => {
    for (const key of SHARED) {
      expect(mac[key], key).toBeDefined();
      expect(windows[key], key).toEqual(mac[key]);
    }
  });

  it('is solid, with no effect of a Mac', () => {
    expect(windows.transparent).toBe(false);
    expect(windows).not.toHaveProperty('windowEffects');
    expect(windows).not.toHaveProperty('titleBarStyle');
    expect(windows).not.toHaveProperty('trafficLightPosition');
  });

  it('keeps the address its saved page data belongs to', () => {
    expect(windows.useHttpsScheme).toBe(false);
  });
});
