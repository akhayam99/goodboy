// @vitest-environment node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { windowLookOf } from '../../features/workspace/windowLookOf';

type WindowConfig = Readonly<Record<string, unknown>>;
type Config = { readonly app: { readonly windows: readonly WindowConfig[] } };
type WindowIn = { readonly file: string };

const SHARED = [
  'title',
  'width',
  'height',
  'minWidth',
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

  it('fits a laptop of 1920 by 1080 at 150 percent, taskbar and title bar taken off', () => {
    expect(windows.preventOverflow).toBe(true);
    expect(windows.minHeight).toBeLessThanOrEqual(1080 / 1.5 - 48 - 32);
  });

  it('is solid, with no effect of a Mac', () => {
    expect(windows.transparent).toBe(false);
    expect(windows).not.toHaveProperty('windowEffects');
    expect(windows).not.toHaveProperty('titleBarStyle');
    expect(windows).not.toHaveProperty('trafficLightPosition');
  });

  it('starts in the colour of the first page, never white', () => {
    const page = readFileSync(join(__dirname, '..', '..', '..', 'index.html'), 'utf8');
    expect(page).toContain('--shell-chrome: oklch(0.165 0.004 264);');
    expect(windows.backgroundColor).toBe('#0d0e10');
  });

  it('keeps the address its saved page data belongs to', () => {
    expect(windows.useHttpsScheme).toBe(false);
  });

  it('opens a second window with the same page settings, or the web view refuses it', () => {
    const { scrollBarStyle, useHttpsScheme, minHeight, preventOverflow } = windows;
    expect(windowLookOf({ platform: 'win32' })).toEqual({
      scrollBarStyle,
      useHttpsScheme,
      minHeight,
      preventOverflow,
    });
  });

  it('gives a second window on a Mac the title bar of the first', () => {
    const { titleBarStyle, hiddenTitle, trafficLightPosition } = mac;
    const look = windowLookOf({ platform: 'darwin' });
    expect(String(titleBarStyle).toLowerCase()).toBe(look.titleBarStyle);
    expect(hiddenTitle).toBe(look.hiddenTitle);
    expect(trafficLightPosition).toEqual({
      x: look.trafficLightPosition?.x,
      y: look.trafficLightPosition?.y,
    });
    expect(windowLookOf({ platform: 'linux' })).toEqual({});
  });
});
