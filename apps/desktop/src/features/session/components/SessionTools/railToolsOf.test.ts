// @vitest-environment node
import { nextSessionId } from '@goodboy/types/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { railToolsOf } from './railToolsOf';

const SESSION_ID = nextSessionId();

const panes = (): ReadonlyArray<string> =>
  railToolsOf({ sessionId: SESSION_ID }).map((tool) => tool.pane);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the tool rail', () => {
  it('leaves the browser and monitoring out on Windows and keeps the other tools in order', () => {
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' });

    expect(panes()).toEqual(['terminal', 'ask', 'assistant']);
  });

  it.each([
    ['macOS', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)'],
    ['Linux', 'Mozilla/5.0 (X11; Linux x86_64)'],
  ])('keeps the browser on %s', (_name, userAgent) => {
    vi.stubGlobal('navigator', { userAgent });

    expect(panes()).toEqual(['terminal', 'browser', 'monitoring', 'ask', 'assistant']);
  });
});
