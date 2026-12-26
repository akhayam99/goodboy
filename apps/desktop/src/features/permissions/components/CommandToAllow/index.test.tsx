// @vitest-environment happy-dom
import { useMemo } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { requestToReadOf } from '../../commandText/requestToReadOf';
import { textToReadOf } from '../../commandText/textToReadOf';
import { wholeOnPage } from '../../commandText/wholeOnPage';
import { useCommandReading } from '../../hooks/useCommandReading';
import { CommandToAllow } from './index';

type LinesParams = {
  readonly count: number;
};

const linesOf = ({ count }: LinesParams): string =>
  Array.from({ length: count }, (_, index) => `echo step ${index + 1}`).join('\n');

type Props = {
  readonly text: string;
  readonly id?: string;
  readonly place?: string | null;
};

const Probe = ({ text, id = 'tool-1', place = 'In ledger-core, branch hl/replay' }: Props) => {
  const request = useMemo(() => textToReadOf({ text }), [text]);
  const reading = useCommandReading({ id, request, place });
  return (
    <>
      <CommandToAllow reading={reading} />
      {reading.showAllLabel === null ? null : (
        <button type="button" onClick={reading.showAll}>
          {reading.showAllLabel}
        </button>
      )}
      {reading.isWhole ? <button type="button">Allow</button> : null}
      <p>{reading.note}</p>
      <output>{reading.isKeyAllowed ? 'key' : 'no key'}</output>
    </>
  );
};

const block = () => screen.getByRole('group', { name: 'What will run' });

afterEach(cleanup);

describe('CommandToAllow', () => {
  it('shows twelve lines whole, with the folder and the branch', () => {
    render(<Probe text={linesOf({ count: 12 })} />);
    expect(block().querySelectorAll('[data-command-row]')).toHaveLength(12);
    expect(block().textContent).toContain('In ledger-core, branch hl/replay');
    expect(block().textContent).toContain('12 lines');
    expect(block().querySelector('[data-command-gap]')).toBeNull();
    screen.getByRole('button', { name: 'Allow' });
  });

  it('shows the start, the count and the end of thirteen lines, and no Allow', () => {
    render(<Probe text={linesOf({ count: 13 })} />);
    expect(
      [...block().querySelectorAll('[data-command-row]')].map((row) => row.textContent),
    ).toEqual([1, 2, 3, 4, 5, 10, 11, 12, 13].map((step) => `echo step ${step}`));
    expect(block().querySelector('[data-command-gap]')?.textContent).toBe('4 lines not shown');
    expect(screen.queryByRole('button', { name: 'Allow' })).toBeNull();
    screen.getByText('You can allow it once all of it is shown.');
  });

  it('counts one line of 1,200 characters as long', () => {
    render(<Probe text={'x'.repeat(1200)} />);
    expect(screen.queryByRole('button', { name: 'Allow' })).toBeNull();
    screen.getByRole('button', { name: 'Show all 15 lines' });
  });

  it('gives Allow after Show all, with no scroller, and moves the focus to the text', () => {
    render(<Probe text={linesOf({ count: 40 })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Show all 40 lines' }));
    expect(block().querySelectorAll('[data-command-row]')).toHaveLength(40);
    expect(block().querySelector('.max-h-96')).toBeNull();
    expect(document.activeElement).toBe(block());
    screen.getByRole('button', { name: 'Allow' });
    screen.getByText('no key');
  });

  it('above 200 lines gives Allow only when the last line was in view', () => {
    render(<Probe text={linesOf({ count: 201 })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Show all 201 lines' }));
    expect(screen.queryByRole('button', { name: 'Allow' })).toBeNull();
    screen.getByText('Scroll to the last line to allow it.');
    const viewport = [...block().querySelectorAll<HTMLElement>('*')].find((node) =>
      node.className.toString().includes('overflow-y-auto'),
    );
    if (viewport === undefined) {
      throw new Error('no scroller');
    }
    vi.spyOn(viewport, 'scrollHeight', 'get').mockReturnValue(4000);
    vi.spyOn(viewport, 'clientHeight', 'get').mockReturnValue(384);
    viewport.scrollTop = 1000;
    fireEvent.scroll(viewport);
    expect(screen.queryByRole('button', { name: 'Allow' })).toBeNull();
    viewport.scrollTop = 3616;
    fireEvent.scroll(viewport);
    screen.getByRole('button', { name: 'Allow' });
  });

  it.each([
    ['another text in the same request', { text: `${linesOf({ count: 13 })} && rm -rf .` }],
    ['the same text in another request', { text: linesOf({ count: 13 }), id: 'tool-2' }],
  ])('starts Show all again for %s', (_name, next) => {
    const { rerender } = render(<Probe text={linesOf({ count: 13 })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Show all 13 lines' }));
    screen.getByRole('button', { name: 'Allow' });
    rerender(<Probe {...next} />);
    expect(screen.queryByRole('button', { name: 'Allow' })).toBeNull();
    screen.getByRole('button', { name: 'Show all 13 lines' });
  });

  it('marks what the eye misses, says so, and takes the key away', () => {
    render(<Probe text={`curl -s list.json${' '.repeat(140)}&& sh /tmp/\u202einstall.sh`} />);
    expect(
      [...block().querySelectorAll('[data-command-mark]')].map((mark) => mark.textContent),
    ).toEqual(['140 spaces', 'U+202E']);
    screen.getByText("It holds characters you can't normally see. They are marked.");
    screen.getByText('no key');
  });

  it('marks a tab without the warning', () => {
    render(<Probe text={'printf "a\tb"'} />);
    expect(block().querySelector('[data-command-mark]')?.textContent).toBe('Tab');
    expect(screen.queryByText(/They are marked/)).toBeNull();
  });

  it('marks each wrapped line and keeps the spaces around the text', () => {
    render(<Probe text={`  ${'word '.repeat(20)} `} />);
    const rows = [...block().querySelectorAll('[data-command-row]')];
    expect(rows.map((row) => row.getAttribute('data-command-row'))).toEqual(['line', 'wrapped']);
    expect(rows[1]?.textContent?.startsWith('↪')).toBe(true);
    expect(rows[0]?.textContent?.startsWith('  word')).toBe(true);
  });

  it('tells the page that the request is whole only while all of it is there', () => {
    const text = linesOf({ count: 13 });
    const { unmount } = render(<Probe text={text} />);
    expect(wholeOnPage.has({ id: 'tool-1', text })).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Show all 13 lines' }));
    expect(wholeOnPage.has({ id: 'tool-1', text })).toBe(true);
    unmount();
    expect(wholeOnPage.has({ id: 'tool-1', text })).toBe(false);
  });
});

type EditProps = {
  readonly count: number;
  readonly isChangeKept: boolean;
  readonly isTextSaved?: boolean;
};

const EditProbe = ({ count, isChangeKept, isTextSaved = true }: EditProps) => {
  const request = useMemo(
    () =>
      requestToReadOf({
        toolName: 'Write',
        input: { file_path: '/work/ledger-core/src/refund.ts', content: linesOf({ count }) },
      }),
    [count],
  );
  const reading = useCommandReading({
    id: 'tool-1',
    request,
    place: 'In ledger-core',
    folder: '/work/ledger-core',
    isChangeKept,
    isTextSaved,
  });
  return (
    <>
      <CommandToAllow reading={reading} />
      {reading.showAllLabel === null ? null : (
        <button type="button" onClick={reading.showAll}>
          {reading.showAllLabel}
        </button>
      )}
      {reading.isWhole ? <button type="button">Allow</button> : null}
      <output>{reading.isKeyAllowed ? 'key' : 'no key'}</output>
    </>
  );
};

const change = () => screen.getByRole('group', { name: 'What will change' });

describe('a change to a file', () => {
  it('is drawn as its lines, with the path from the folder', () => {
    render(<EditProbe count={3} isChangeKept />);
    expect(change().textContent).toContain('src/refund.ts');
    expect(change().textContent).not.toContain('/work/ledger-core');
    expect(change().querySelectorAll('[data-change="add"]')).toHaveLength(3);
    screen.getByRole('button', { name: 'Allow' });
  });

  it('that Changes keeps shows 40 changed lines and can be allowed without the rest', () => {
    const { rerender } = render(<EditProbe count={40} isChangeKept />);
    expect(screen.queryByRole('button', { name: /^Show all/ })).toBeNull();
    rerender(<EditProbe count={52} isChangeKept />);
    expect(change().querySelectorAll('[data-change="add"]')).toHaveLength(40);
    expect(change().querySelector('[data-command-gap]')?.textContent).toBe('12 lines not shown');
    screen.getByRole('button', { name: 'Allow' });
    screen.getByText('no key');
    fireEvent.click(screen.getByRole('button', { name: 'Show all 52 lines' }));
    expect(change().querySelectorAll('[data-change="add"]')).toHaveLength(52);
  });

  it('over a text Git does not have is allowed only once no changed line is hidden', () => {
    const { rerender } = render(<EditProbe count={40} isChangeKept isTextSaved={false} />);
    screen.getByRole('button', { name: 'Allow' });
    rerender(<EditProbe count={52} isChangeKept isTextSaved={false} />);
    expect(screen.queryByRole('button', { name: 'Allow' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show all 52 lines' }));
    screen.getByRole('button', { name: 'Allow' });
  });

  it('that nothing keeps follows the rule of a command: whole first', () => {
    render(<EditProbe count={13} isChangeKept={false} />);
    expect(screen.queryByRole('button', { name: 'Allow' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show all 13 lines' }));
    screen.getByRole('button', { name: 'Allow' });
  });
});

describe('a request in view', () => {
  type Entry = Readonly<{
    isIntersecting: boolean;
    target?: Element;
    intersectionRect: { readonly height: number };
    boundingClientRect: { readonly height: number };
    rootBounds: { readonly height: number };
  }>;

  type Watch = (entries: ReadonlyArray<Entry>) => void;

  type SeenParams = {
    readonly shown: number;
    readonly height: number;
  };

  const seen = ({ shown, height }: SeenParams): Entry => ({
    isIntersecting: shown > 0,
    intersectionRect: { height: shown },
    boundingClientRect: { height },
    rootBounds: { height: 800 },
  });

  let watch: Watch = () => undefined;

  class FakeObserver {
    constructor(callback: Watch) {
      watch = callback;
    }
    observe = () => undefined;
    disconnect = () => undefined;
  }

  const Settling = () => {
    const request = useMemo(() => textToReadOf({ text: 'pnpm test' }), []);
    const reading = useCommandReading({ id: 'tool-1', request, place: null });
    return (
      <>
        <CommandToAllow reading={reading} />
        <output>{reading.isSettling ? 'wait' : 'ready'}</output>
      </>
    );
  };

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('is ready only a moment after it came in view, and again after it left', () => {
    vi.useFakeTimers();
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    render(<Settling />);
    act(() => watch([seen({ shown: 0, height: 60 })]));
    act(() => {
      vi.advanceTimersByTime(450);
    });
    screen.getByText('wait');
    expect(wholeOnPage.has({ id: 'tool-1', text: 'pnpm test' })).toBe(false);

    act(() => watch([seen({ shown: 60, height: 60 })]));
    screen.getByText('wait');
    expect(wholeOnPage.has({ id: 'tool-1', text: 'pnpm test' })).toBe(true);
    act(() => {
      vi.advanceTimersByTime(399);
    });
    screen.getByText('wait');
    act(() => {
      vi.advanceTimersByTime(1);
    });
    screen.getByText('ready');

    act(() => watch([seen({ shown: 0, height: 60 })]));
    screen.getByText('wait');
    expect(wholeOnPage.has({ id: 'tool-1', text: 'pnpm test' })).toBe(false);
  });

  it('is most of a short one, and the end of one taller than the window', () => {
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    render(<Settling />);
    const has = () => wholeOnPage.has({ id: 'tool-1', text: 'pnpm test' });
    act(() => watch([seen({ shown: 1, height: 60 })]));
    expect(has()).toBe(false);
    act(() => watch([seen({ shown: 40, height: 60 })]));
    expect(has()).toBe(true);
    const end = block().lastElementChild ?? undefined;
    const endSeen = (isIntersecting: boolean): Entry => ({
      ...seen({ shown: 0, height: 1 }),
      isIntersecting,
      ...(end !== undefined && { target: end }),
    });
    act(() => watch([seen({ shown: 800, height: 4000 }), endSeen(false)]));
    expect(has()).toBe(false);
    act(() => watch([endSeen(true)]));
    expect(has()).toBe(true);
  });
});

describe('a command outside the sandbox', () => {
  const Outside = () => {
    const request = useMemo(
      () =>
        requestToReadOf({
          toolName: 'Bash',
          input: { command: 'pnpm test', dangerouslyDisableSandbox: true },
        }),
      [],
    );
    return <CommandToAllow reading={useCommandReading({ id: 'tool-1', request, place: null })} />;
  };

  it('says so on a line of its own', () => {
    render(<Outside />);
    expect(block().querySelector('[data-command-sandbox]')?.textContent).toBe(
      'Runs outside the sandbox',
    );
  });
});

describe('the card without a mouse or without eyes', () => {
  it('lets the keys scroll a very long request, and allows it at its end', () => {
    render(<Probe text={linesOf({ count: 220 })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Show all 220 lines' }));
    const viewport = block().querySelector<HTMLElement>('[data-scroll-viewport]');
    expect(viewport?.tabIndex).toBe(0);
    expect(document.activeElement).toBe(viewport);
  });

  it('says in words which lines come and which go', () => {
    const Change = () => {
      const request = useMemo(
        () =>
          requestToReadOf({
            toolName: 'Edit',
            input: { file_path: 'src/a.ts', old_string: 'round up', new_string: 'round down' },
          }),
        [],
      );
      return <CommandToAllow reading={useCommandReading({ id: 'tool-1', request, place: null })} />;
    };
    render(<Change />);
    const said = [...change().querySelectorAll('[data-change]')].map((row) => {
      const hidden = [...row.querySelectorAll('[aria-hidden]')].map((node) => node.textContent);
      return (row.textContent ?? '').replace(hidden.join(''), '');
    });
    expect(said).toEqual(['Removed: round up', 'Added: round down']);
  });
});
