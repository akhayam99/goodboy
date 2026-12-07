// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { nextSessionId } from '@goodboy/types/testing';
import { openPlaceOf } from './openPlaceOf';

const SESSION_ID = nextSessionId();
const WEB = { kind: 'web', url: 'https://docs.harborline.dev/tax' } as const;
const WINDOWS_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0 Safari/537.36';
const MAC_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('where a web link opens', () => {
  it('goes to the default browser on Windows even with a session and the Goodboy setting', () => {
    vi.stubGlobal('navigator', { userAgent: WINDOWS_UA });

    expect(
      openPlaceOf({ target: WEB, mode: 'goodboy', isOwnClick: false, sessionId: SESSION_ID }),
    ).toBe('your-browser');
  });

  it('stays beside the session on macOS', () => {
    vi.stubGlobal('navigator', { userAgent: MAC_UA });

    expect(
      openPlaceOf({ target: WEB, mode: 'goodboy', isOwnClick: false, sessionId: SESSION_ID }),
    ).toBe('beside-session');
  });
});
