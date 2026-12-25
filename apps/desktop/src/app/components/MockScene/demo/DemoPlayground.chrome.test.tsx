// @vitest-environment happy-dom
// @vitest-environment-options {"settings":{"enableIframePageLoading":true,"navigation":{"disableChildFrameNavigation":true}}}

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { DemoPlayground } from './DemoPlayground';
import { DEMO_THEME_KEY } from './demoThemeKey';
import { HINT_PROGRESS_KEY } from './hints/hintProgressKey';
import { DEFAULT_GROUP_ID } from './defaultGroupId';
import { DEMO_CHAPTERS } from './demoChapters';
import { DEMO_PROTOCOL } from './director/demoProtocol';
import { currentPlatform } from '../../../../shared/platform';

const SETUP_ID = DEFAULT_GROUP_ID;

const STAGE_BOX = new DOMRect(0, 0, 1440, 900);

const visibleFrame = (): HTMLIFrameElement => {
  const frame = document.querySelector<HTMLIFrameElement>('iframe[data-shown="true"]');
  if (frame === null) {
    throw new Error('no visible frame');
  }
  return frame;
};

type SendParams = {
  readonly frame: HTMLIFrameElement;
  readonly data: Readonly<Record<string, unknown>>;
  readonly source?: MessageEventSource | null;
  readonly origin?: string;
};

const send = ({
  frame,
  data,
  source = frame.contentWindow,
  origin = window.location.origin,
}: SendParams) => {
  act(() => {
    window.dispatchEvent(
      new MessageEvent('message', {
        data: { channel: DEMO_PROTOCOL.channel, version: DEMO_PROTOCOL.version, ...data },
        origin,
        source,
      }),
    );
  });
};

const ready = ({ frame }: { readonly frame: HTMLIFrameElement }) =>
  send({
    frame,
    data: { generation: 0, type: 'ready', elapsedMs: 0, durationMs: 0, cueIndex: 0 },
  });

type AgentParams = {
  readonly userAgent: string;
};

const visitOn = ({ userAgent }: AgentParams) => {
  vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(userAgent);
};

const MAC_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_6) AppleWebKit/605.1.15';

const rootOf = (): HTMLElement => {
  const root = screen.getByRole('heading', { level: 1 }).closest<HTMLElement>('[tabindex="-1"]');
  if (root === null) {
    throw new Error('missing playground root');
  }
  return root;
};

type DoneParams = {
  readonly ids: ReadonlyArray<string>;
};

const seedDone = ({ ids }: DoneParams) => {
  window.sessionStorage.setItem(
    HINT_PROGRESS_KEY,
    JSON.stringify(
      Object.fromEntries(
        DEMO_CHAPTERS.filter((chapter) => [SETUP_ID, ...ids].includes(chapter.id)).map(
          (chapter) => [chapter.id, { tried: chapter.hints.map((entry) => entry.id), epoch: 0 }],
        ),
      ),
    ),
  );
};

const warmNext = ({ frame }: { readonly frame: HTMLIFrameElement }) => {
  ready({ frame });
  const guide = DEMO_CHAPTERS.find((chapter) => chapter.id === 'guide');
  send({ frame, data: { generation: 0, type: 'tried', hintId: guide?.hints[0]?.id ?? '' } });
};

const ALL_IDS = DEMO_CHAPTERS.map((chapter) => chapter.id);

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  seedDone({ ids: [] });
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(STAGE_BOX);
  window.history.replaceState(null, '', '/?scene=demo');
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  vi.spyOn(Animation.prototype, 'cancel').mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '/');
});

describe('demo playground chrome', () => {
  it('links the logo and a back link to the website', () => {
    render(<DemoPlayground />);
    expect(screen.getByRole('link', { name: 'Goodboy website' }).getAttribute('href')).toBe(
      'https://getgoodboy.dev/?theme=dark',
    );
    expect(screen.getByRole('link', { name: 'getgoodboy.dev' }).getAttribute('href')).toBe(
      'https://getgoodboy.dev/?theme=dark',
    );
  });

  it('offers Download for macOS in exactly one place, the Get Goodboy screen', () => {
    visitOn({ userAgent: MAC_AGENT });
    for (const [index, id] of ALL_IDS.entries()) {
      window.sessionStorage.clear();
      if (index > 0) {
        seedDone({ ids: ALL_IDS.slice(1, index) });
      }
      window.history.replaceState(null, '', `/?scene=demo#${id}`);
      const view = render(<DemoPlayground />);
      expect(window.location.hash).toBe(`#${id}`);
      expect(screen.queryAllByRole('link', { name: /Download for macOS/ })).toHaveLength(0);
      view.unmount();
    }
    seedDone({ ids: ALL_IDS });
    window.history.replaceState(null, '', '/?scene=demo#get');
    render(<DemoPlayground />);
    expect(screen.getAllByRole('link', { name: /Download for macOS/ })).toHaveLength(1);
    expect(document.querySelector('header')?.querySelector('a[target="_blank"]')).toBeNull();
  });

  it('closes on a Get Goodboy screen with a recap of the four groups, the download, the star and a replay', () => {
    seedDone({ ids: ALL_IDS });
    visitOn({ userAgent: MAC_AGENT });
    window.history.replaceState(null, '', '/?scene=demo#get');
    render(<DemoPlayground />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Get Goodboy');
    const closing = screen.getByTestId('demo-closing');
    const recap = within(closing).getByRole('list', { name: 'What you did' });
    expect(Array.from(recap.querySelectorAll('li')).map((row) => row.textContent)).toEqual(
      DEMO_CHAPTERS.map((chapter) => chapter.outro),
    );
    expect(recap.querySelectorAll('[data-node-state="done"]')).toHaveLength(DEMO_CHAPTERS.length);
    within(closing).getByRole('button', { name: 'Replay the demo' });
    expect(
      within(closing)
        .getByRole('link', { name: /Download for macOS/ })
        .getAttribute('href'),
    ).toBe('https://getgoodboy.dev/?theme=dark#install');
    expect(within(closing).getByRole('link', { name: 'Star on GitHub' }).getAttribute('href')).toBe(
      'https://github.com/akhayam99/goodboy',
    );
    expect(within(closing).getAllByRole('link')).toHaveLength(2);
    expect(within(closing).queryAllByRole('heading')).toHaveLength(0);
    expect(screen.getAllByRole('heading', { name: 'Get Goodboy' })).toHaveLength(1);
    expect(document.querySelector('iframe')).toBeNull();
  });

  it('drops the hint controls on the Get Goodboy screen', () => {
    seedDone({ ids: ALL_IDS });
    window.history.replaceState(null, '', '/?scene=demo#get');
    render(<DemoPlayground />);
    const header = document.querySelector('header');
    if (header === null) {
      throw new Error('no top bar');
    }
    expect(within(header).queryByRole('button', { name: /hint/i })).toBeNull();
    within(header).getByRole('button', { name: 'Restart' });
  });

  it('replays the whole demo from the Get Goodboy screen', () => {
    seedDone({ ids: ALL_IDS });
    window.history.replaceState(null, '', '/?scene=demo#get');
    render(<DemoPlayground />);
    fireEvent.click(screen.getByRole('button', { name: 'Replay the demo' }));
    expect(window.location.hash).toBe('#setup');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Set up Goodboy');
    const rail = screen.getByRole('navigation', { name: 'Playground groups' });
    const rows = Array.from(rail.querySelectorAll('button[data-access]'));
    expect(rows.map((row) => row.getAttribute('data-access'))).toEqual([
      'open',
      'locked',
      'locked',
      'locked',
      'locked',
    ]);
  });

  it('checks the Get Goodboy node on the rail once the story has reached it', () => {
    seedDone({ ids: ALL_IDS });
    window.history.replaceState(null, '', '/?scene=demo#ship');
    render(<DemoPlayground />);
    const closingRow = () =>
      Array.from(
        screen
          .getByRole('navigation', { name: 'Playground groups' })
          .querySelectorAll('button[data-access]'),
      ).at(-1);
    expect(window.location.hash).toBe('#get');
    expect(closingRow()?.getAttribute('data-access')).toBe('done');
  });

  it('replays Review and ship when the visitor steps back from Get Goodboy', () => {
    seedDone({ ids: ALL_IDS });
    window.history.replaceState(null, '', '/?scene=demo#get');
    render(<DemoPlayground />);
    fireEvent.keyDown(rootOf(), { key: 'ArrowLeft', code: 'ArrowLeft' });
    expect(window.location.hash).toBe('#ship');
    const rows = Array.from(
      screen
        .getByRole('navigation', { name: 'Playground groups' })
        .querySelectorAll('button[data-access]'),
    );
    expect(rows.map((row) => row.getAttribute('data-access'))).toEqual([
      'done',
      'done',
      'done',
      'done',
      'open',
    ]);
  });

  it('offers the Linux download to a Linux visitor', () => {
    seedDone({ ids: ALL_IDS });
    visitOn({ userAgent: 'Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:140.0)' });
    window.history.replaceState(null, '', '/?scene=demo#get');
    render(<DemoPlayground />);
    const closing = screen.getByTestId('demo-closing');
    expect(
      within(closing)
        .getByRole('link', { name: /Download for Linux/ })
        .getAttribute('href'),
    ).toBe('https://getgoodboy.dev/?theme=dark#install');
    expect(screen.queryAllByRole('link', { name: /Download for macOS/ })).toHaveLength(0);
  });

  it('tells a Windows visitor that Windows is on the way, with no download', () => {
    seedDone({ ids: ALL_IDS });
    visitOn({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' });
    window.history.replaceState(null, '', '/?scene=demo#get');
    render(<DemoPlayground />);
    const closing = screen.getByTestId('demo-closing');
    expect(within(closing).queryAllByRole('link', { name: /Download/ })).toHaveLength(0);
    expect(within(closing).getAllByRole('link')).toHaveLength(1);
    expect(within(closing).getByRole('note').textContent).toBe(
      'Goodboy for Windows is on the way.',
    );
  });

  it('follows the theme in the download link', () => {
    seedDone({ ids: ALL_IDS });
    visitOn({ userAgent: MAC_AGENT });
    window.history.replaceState(null, '', '/?scene=demo&theme=light#get');
    render(<DemoPlayground />);
    expect(
      within(screen.getByTestId('demo-closing'))
        .getByRole('link', { name: /Download for macOS/ })
        .getAttribute('href'),
    ).toBe('https://getgoodboy.dev/?theme=light#install');
  });

  it('draws no rail, no chapter title and no footer navigation around the stage', () => {
    render(<DemoPlayground />);
    expect(screen.queryByRole('list', { name: 'Steps in this group' })).toBeNull();
    expect(screen.queryByRole('navigation', { name: 'Playground navigation' })).toBeNull();
    expect(screen.getAllByRole('navigation')).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 }).className).toContain('sr-only');
  });

  it('shows only the four moments until the story has reached Get Goodboy', () => {
    render(<DemoPlayground />);
    const rail = screen.getByRole('navigation', { name: 'Playground groups' });
    const rows = Array.from(rail.querySelectorAll('button[data-access]'));
    expect(rows).toHaveLength(DEMO_CHAPTERS.length);
    expect(rows.map((row) => row.textContent)).not.toContain('Get Goodboy');
  });

  it('keeps the Get Goodboy tick out of the group count and after the moments', () => {
    seedDone({ ids: ALL_IDS });
    window.history.replaceState(null, '', '/?scene=demo#ship');
    render(<DemoPlayground />);
    const rail = screen.getByRole('navigation', { name: 'Playground groups' });
    const rows = Array.from(rail.querySelectorAll('button[data-access]'));
    expect(rows.at(-1)?.textContent).toContain('Get Goodboy');
    expect(rows.at(-1)?.textContent).not.toMatch(/\d of \d/);
    expect(rows).toHaveLength(DEMO_CHAPTERS.length + 1);
  });

  it('opens Get Goodboy from the rail and goes back to the last group', () => {
    seedDone({ ids: ALL_IDS });
    render(<DemoPlayground />);
    fireEvent.click(screen.getByRole('button', { name: /Get Goodboy/ }));
    expect(window.location.hash).toBe('#get');
    fireEvent.keyDown(rootOf(), { key: 'ArrowLeft', code: 'ArrowLeft' });
    expect(window.location.hash).toBe(`#${DEMO_CHAPTERS.at(-1)?.id ?? ''}`);
  });

  it('opens in the theme named in the url, which beats the stored one, then drops it from the url', () => {
    seedDone({ ids: ['bring'] });
    window.localStorage.setItem(DEMO_THEME_KEY, 'dark');
    window.history.replaceState(null, '', '/?scene=demo&theme=light#direction');
    render(<DemoPlayground />);
    expect(visibleFrame().getAttribute('src')).toContain('theme=light');
    expect(screen.queryByRole('button', { name: 'Switch to dark theme' })).not.toBeNull();
    expect(window.location.search).toBe('?scene=demo');
    expect(window.location.hash).toBe('#direction');
    expect(window.localStorage.getItem(DEMO_THEME_KEY)).toBe('dark');
  });

  it('opens in the stored theme when the url names none', () => {
    window.localStorage.setItem(DEMO_THEME_KEY, 'light');
    render(<DemoPlayground />);
    expect(visibleFrame().getAttribute('src')).toContain('theme=light');
  });

  it('stores the theme the visitor picks and survives blocked storage', () => {
    render(<DemoPlayground />);
    fireEvent.click(screen.getByRole('button', { name: 'Switch to light theme' }));
    expect(window.localStorage.getItem(DEMO_THEME_KEY)).toBe('light');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    fireEvent.click(screen.getByRole('button', { name: 'Switch to dark theme' }));
    expect(screen.queryByRole('button', { name: 'Switch to light theme' })).not.toBeNull();
  });

  it('tells every ready frame about a theme change without reloading it', () => {
    render(<DemoPlayground />);
    const frame = visibleFrame();
    const post = vi.spyOn(frame.contentWindow ?? window, 'postMessage');
    ready({ frame });
    fireEvent.click(screen.getByRole('button', { name: 'Switch to light theme' }));
    expect(post).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'theme', theme: 'light', generation: 0 }),
      window.location.origin,
    );
    expect(visibleFrame()).toBe(frame);
  });

  it('follows a theme the app inside the frame reports', () => {
    render(<DemoPlayground />);
    const frame = visibleFrame();
    ready({ frame });
    send({ frame, data: { generation: 0, type: 'theme', theme: 'light' } });
    expect(screen.queryByRole('button', { name: 'Switch to dark theme' })).not.toBeNull();
    expect(window.localStorage.getItem(DEMO_THEME_KEY)).toBe('light');
  });

  it('ignores a theme report from another origin, another window or with a bad value', () => {
    render(<DemoPlayground />);
    const frame = visibleFrame();
    ready({ frame });
    send({
      frame,
      data: { generation: 0, type: 'theme', theme: 'light' },
      origin: 'https://example.com',
    });
    send({ frame, data: { generation: 0, type: 'theme', theme: 'light' }, source: window });
    send({ frame, data: { generation: 0, type: 'theme', theme: 'sepia' } });
    expect(screen.queryByRole('button', { name: 'Switch to light theme' })).not.toBeNull();
  });

  it('hands the command palette, find and sidebar keys to the frame', () => {
    render(<DemoPlayground />);
    const frame = visibleFrame();
    const post = vi.spyOn(frame.contentWindow ?? window, 'postMessage');
    ready({ frame });
    const isMac = currentPlatform() === 'darwin';
    fireEvent.keyDown(rootOf(), { key: 'k', code: 'KeyK', metaKey: isMac, ctrlKey: !isMac });
    expect(post).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'shortcut', code: 'KeyK' }),
      window.location.origin,
    );
    fireEvent.keyDown(rootOf(), { key: 'f', code: 'KeyF', metaKey: isMac, ctrlKey: !isMac });
    fireEvent.keyDown(rootOf(), { key: 'b', code: 'KeyB', metaKey: isMac, ctrlKey: !isMac });
    const codes = post.mock.calls
      .map(([message]) => (typeof message === 'object' && message !== null ? message.code : null))
      .filter((code) => code !== null && code !== undefined);
    expect(codes).toEqual(['KeyK', 'KeyF', 'KeyB']);
  });

  it('holds a shortcut pressed while the frame loads and sends it once the frame is ready', () => {
    render(<DemoPlayground />);
    const frame = visibleFrame();
    const post = vi.spyOn(frame.contentWindow ?? window, 'postMessage');
    const isMac = currentPlatform() === 'darwin';
    fireEvent.keyDown(rootOf(), { key: 'k', code: 'KeyK', metaKey: isMac, ctrlKey: !isMac });
    expect(post.mock.calls.some(([message]) => message?.type === 'shortcut')).toBe(false);
    ready({ frame });
    const sent = post.mock.calls.filter(([message]) => message?.type === 'shortcut');
    expect(sent).toHaveLength(1);
    expect(sent[0]?.[0]).toMatchObject({ code: 'KeyK' });
    ready({ frame });
    expect(post.mock.calls.filter(([message]) => message?.type === 'shortcut')).toHaveLength(1);
  });

  it('drops a held shortcut when another group opens before its frame is ready', () => {
    seedDone({ ids: ['bring'] });
    window.history.replaceState(null, '', '/?scene=demo#direction');
    render(<DemoPlayground />);
    const first = visibleFrame();
    const isMac = currentPlatform() === 'darwin';
    fireEvent.keyDown(rootOf(), { key: 'k', code: 'KeyK', metaKey: isMac, ctrlKey: !isMac });
    fireEvent.click(
      within(screen.getByRole('navigation', { name: 'Playground groups' })).getByRole('button', {
        name: /^Hand off the work/,
      }),
    );
    const frames = Array.from(document.querySelectorAll('iframe')).filter(
      (entry) => entry !== first,
    );
    const posts = [first, ...frames].map((entry) =>
      vi.spyOn(entry.contentWindow ?? window, 'postMessage'),
    );
    for (const entry of [first, ...frames]) {
      ready({ frame: entry });
    }
    expect(
      posts.some((post) => post.mock.calls.some(([message]) => message?.type === 'shortcut')),
    ).toBe(false);
  });

  it('leaves a plain letter and a text field alone', () => {
    render(<DemoPlayground />);
    const frame = visibleFrame();
    const post = vi.spyOn(frame.contentWindow ?? window, 'postMessage');
    ready({ frame });
    const field = document.createElement('input');
    rootOf().appendChild(field);
    fireEvent.keyDown(field, { key: 'ArrowRight', code: 'ArrowRight' });
    fireEvent.keyDown(rootOf(), { key: 'k', code: 'KeyK' });
    expect(window.location.hash).not.toBe('#direction');
    expect(post.mock.calls.some(([message]) => message?.type === 'shortcut')).toBe(false);
  });

  it('keeps the preloaded frame out of the focus order and takes focus back from it', () => {
    seedDone({ ids: ['bring', 'direction'] });
    window.history.replaceState(null, '', '/?scene=demo#guide');
    render(<DemoPlayground />);
    const shown = visibleFrame();
    warmNext({ frame: shown });
    const preloaded = document.querySelector<HTMLIFrameElement>('iframe[data-shown="false"]');
    if (preloaded === null) {
      throw new Error('no preloaded frame');
    }
    expect(preloaded.hasAttribute('inert')).toBe(true);
    expect(preloaded.tabIndex).toBe(-1);
    expect(shown.hasAttribute('inert')).toBe(false);
    act(() => {
      preloaded.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    });
    expect(document.activeElement).toBe(rootOf());
  });

  it('takes focus back from a frame that grabs it while it boots, seen as the window blur', () => {
    seedDone({ ids: ['bring', 'direction'] });
    window.history.replaceState(null, '', '/?scene=demo#guide');
    render(<DemoPlayground />);
    warmNext({ frame: visibleFrame() });
    const preloaded = document.querySelector<HTMLIFrameElement>('iframe[data-shown="false"]');
    if (preloaded === null) {
      throw new Error('no preloaded frame');
    }
    vi.spyOn(document, 'activeElement', 'get').mockReturnValue(preloaded);
    const focus = vi.spyOn(rootOf(), 'focus');
    act(() => {
      window.dispatchEvent(new FocusEvent('blur'));
      vi.advanceTimersByTime(1);
    });
    expect(focus).toHaveBeenCalled();
  });

  it('leaves focus on the shown frame when the visitor works inside it', () => {
    seedDone({ ids: ['bring', 'direction'] });
    window.history.replaceState(null, '', '/?scene=demo#guide');
    render(<DemoPlayground />);
    const shown = visibleFrame();
    ready({ frame: shown });
    shown.focus();
    act(() => {
      shown.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    });
    expect(document.activeElement).toBe(shown);
  });
});
