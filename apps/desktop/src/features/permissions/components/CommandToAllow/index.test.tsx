// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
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
  const reading = useCommandReading({ id, text, place });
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
